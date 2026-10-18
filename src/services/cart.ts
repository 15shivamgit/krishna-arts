import type { TransactionClient } from "@/lib/db-transaction";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { effectivePrice, isOfferActive } from "@/lib/pricing";
import { lowestShipping } from "@/lib/shipping";
import { PUBLIC_PAINTING, type Locale } from "@/services/catalog";
import { readAllSettings } from "@/services/settings";

// The cart stores choices, never prices (Kratavo ADR-033): prices, stock and availability are
// read fresh every time the cart is shown or checked out. A cart belongs to a signed-in user or to
// a guest identified by the signed `cart_token` cookie; the guest cart merges into the account at
// login (lib/cart-route.ts).

export type CartOwner =
  { userId: string; guestToken?: undefined } | { guestToken: string; userId?: undefined };

export const MAX_CART_LINES = 20;

export interface CartLine {
  id: string;
  paintingId: string;
  slug: string;
  title: string;
  image: string | null;
  /** What it costs now (the offer price while an offer runs, lib/pricing.ts). */
  price: number;
  /** The regular price while an offer runs (shown struck through), else null. */
  listPrice: number | null;
  quantity: number;
  /** Current stock (0 when sold). */
  stock: number;
  /** False when the painting was sold, hidden or deleted since it was added. */
  available: boolean;
}

export interface CartView {
  lines: CartLine[];
  /** Pieces that can be bought now. */
  count: number;
  subtotal: number;
  /** The lowest shipping charge, shown as "from ₹X" until the address is known. */
  shippingFrom: number;
  hasUnavailable: boolean;
}

function where(owner: CartOwner) {
  return owner.userId !== undefined ? { userId: owner.userId } : { guestToken: owner.guestToken };
}

const lineInclude = {
  painting: {
    select: {
      id: true,
      slug: true,
      titleEn: true,
      titleHi: true,
      price: true,
      offerPrice: true,
      offerStartsAt: true,
      offerEndsAt: true,
      stock: true,
      isPublished: true,
      deletedAt: true,
      category: { select: { isActive: true, deletedAt: true } },
      images: { select: { url: true }, orderBy: { sortOrder: "asc" as const }, take: 1 },
    },
  },
};

export async function getCartView(
  owner: CartOwner | null,
  locale: Locale = "en",
): Promise<CartView> {
  const settings = await readAllSettings();
  const empty: CartView = {
    lines: [],
    count: 0,
    subtotal: 0,
    shippingFrom: lowestShipping(settings),
    hasUnavailable: false,
  };
  if (!owner) return empty;
  const cart = await getPrisma().cart.findUnique({
    where: where(owner),
    include: { items: { include: lineInclude, orderBy: { createdAt: "asc" } } },
  });
  if (!cart) return empty;

  const now = new Date();
  const lines = cart.items.map((item): CartLine => {
    const p = item.painting;
    const visible = p.isPublished && !p.deletedAt && p.category.isActive && !p.category.deletedAt;
    const title = locale === "hi" && p.titleHi?.trim() ? p.titleHi : p.titleEn;
    return {
      id: item.id,
      paintingId: p.id,
      slug: p.slug,
      title: title.replace(/^\[Sample\]\s*/, ""),
      image: p.images[0]?.url ?? null,
      price: effectivePrice(p, now),
      listPrice: isOfferActive(p, now) ? p.price : null,
      quantity: Math.max(1, Math.min(item.quantity, p.stock || 1)),
      stock: visible ? p.stock : 0,
      available: visible && p.stock >= 1,
    };
  });
  const available = lines.filter((line) => line.available);
  return {
    lines,
    count: available.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: available.reduce((sum, line) => sum + line.price * line.quantity, 0),
    shippingFrom: empty.shippingFrom,
    hasUnavailable: lines.length > available.length,
  };
}

async function sellablePainting(paintingId: string) {
  const painting = await getPrisma().painting.findFirst({
    where: { ...PUBLIC_PAINTING, id: paintingId },
    select: { id: true, stock: true },
  });
  if (!painting) throw new AppError("NOT_FOUND", "This painting is no longer available.");
  if (painting.stock < 1)
    throw new AppError("OUT_OF_STOCK", "Sorry, this painting has just been sold.");
  return painting;
}

/** Adds a painting (again adding the same one raises the quantity, never above the stock). */
export async function addToCart(
  owner: CartOwner,
  input: { paintingId: string; quantity: number },
): Promise<{ quantity: number }> {
  const painting = await sellablePainting(input.paintingId);
  const prisma = getPrisma();
  const cart = await prisma.cart.upsert({
    where: where(owner),
    create: where(owner),
    update: { updatedAt: new Date() },
    select: { id: true, _count: { select: { items: true } } },
  });
  const existing = await prisma.cartItem.findUnique({
    where: { cartId_paintingId: { cartId: cart.id, paintingId: painting.id } },
  });
  if (!existing && cart._count.items >= MAX_CART_LINES) {
    throw new AppError("CONFLICT", `A cart can hold up to ${MAX_CART_LINES} paintings.`);
  }
  const quantity = Math.min((existing?.quantity ?? 0) + input.quantity, painting.stock);
  await prisma.cartItem.upsert({
    where: { cartId_paintingId: { cartId: cart.id, paintingId: painting.id } },
    create: { cartId: cart.id, paintingId: painting.id, quantity },
    update: { quantity },
  });
  return { quantity };
}

async function ownedItem(owner: CartOwner, itemId: string) {
  const item = await getPrisma().cartItem.findFirst({
    where: { id: itemId, cart: where(owner) },
    include: { painting: { select: { stock: true } } },
  });
  if (!item) throw new AppError("NOT_FOUND", "This item is not in your cart.");
  return item;
}

export async function updateCartItem(
  owner: CartOwner,
  itemId: string,
  quantity: number,
): Promise<{ quantity: number }> {
  const item = await ownedItem(owner, itemId);
  const capped = Math.max(1, Math.min(quantity, item.painting.stock || 1));
  await getPrisma().cartItem.update({ where: { id: item.id }, data: { quantity: capped } });
  return { quantity: capped };
}

export async function removeCartItem(owner: CartOwner, itemId: string): Promise<void> {
  const item = await ownedItem(owner, itemId);
  await getPrisma().cartItem.delete({ where: { id: item.id } });
}

export interface MergeResult {
  merged: boolean;
  moved: number;
}

/** At login: the guest's paintings move into the account cart (quantities capped by stock). */
export async function mergeGuestCart(guestToken: string, userId: string): Promise<MergeResult> {
  return getPrisma().$transaction(async (tx) => {
    const guest = await tx.cart.findUnique({
      where: { guestToken },
      include: { items: { include: { painting: { select: { stock: true } } } } },
    });
    if (!guest) return { merged: false, moved: 0 };
    const account = await tx.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });
    let moved = 0;
    for (const item of guest.items) {
      const existing = await tx.cartItem.findUnique({
        where: { cartId_paintingId: { cartId: account.id, paintingId: item.paintingId } },
      });
      const quantity = Math.max(
        1,
        Math.min((existing?.quantity ?? 0) + item.quantity, item.painting.stock || 1),
      );
      await tx.cartItem.upsert({
        where: { cartId_paintingId: { cartId: account.id, paintingId: item.paintingId } },
        create: { cartId: account.id, paintingId: item.paintingId, quantity },
        update: { quantity },
      });
      moved += 1;
    }
    await tx.cart.delete({ where: { id: guest.id } });
    return { merged: true, moved };
  });
}

/** After payment: the paintings just bought leave the buyer's cart; anything added since stays. */
export async function removeOrderedItems(
  client: Pick<TransactionClient, "orderItem" | "cart" | "cartItem">,
  orderId: string,
  userId: string,
): Promise<void> {
  const cart = await client.cart.findUnique({ where: { userId }, select: { id: true } });
  if (!cart) return;
  const items = await client.orderItem.findMany({
    where: { orderId },
    select: { paintingId: true },
  });
  await client.cartItem.deleteMany({
    where: { cartId: cart.id, paintingId: { in: items.map((item) => item.paintingId) } },
  });
}
