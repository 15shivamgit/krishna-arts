import type { Prisma } from "@/generated/prisma/client";
import { runTransaction, type TransactionClient } from "@/lib/db-transaction";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import {
  couponDiscount,
  couponProblem,
  normalizeCouponCode,
  type CouponProblem,
} from "@/lib/coupons";
import { getPrisma } from "@/lib/prisma";
import { effectivePrice, isOfferActive } from "@/lib/pricing";
import { shippingBlock, shippingCharge, zoneFor, type ShippingZone } from "@/lib/shipping";
import { formatSize } from "@/lib/size";
import { getPaymentGateway } from "@/services/payment-gateway";
import { nextSequence } from "@/services/sequences";
import { readAllSettings, type AllSettings } from "@/services/settings";
import { restoreStock, takeStock } from "@/services/stock";

// Checkout (02-architecture.md, Payment safety rules): login required; the amount is always
// computed here from the database (paintings + shipping setting). The client's total is only a
// guard. Placing an order reserves the paintings at once (conditional stock decrement); an unpaid
// order is cancelled after 30 minutes and the paintings go back on sale.

export const UNPAID_ORDER_TTL_MINUTES = 30;

export interface QuoteLine {
  paintingId: string;
  slug: string;
  title: string;
  image: string | null;
  size: string;
  material: string;
  /** What is charged: the offer price while an offer runs (lib/pricing.ts). */
  unitPrice: number;
  /** The regular price while an offer runs; such lines get no coupon discount. */
  listPrice: number | null;
  quantity: number;
}

export interface Quote {
  lines: QuoteLine[];
  zone: ShippingZone;
  /** Paintings at their current prices (offers applied). */
  subtotal: number;
  shipping: number;
  /** Coupon discount; total = subtotal + shipping - discount. */
  discount: number;
  /** The coupon that gave the discount (normalised code). */
  coupon: { code: string } | null;
  /** Why the entered coupon was not applied (shown in the buyer's language), with its minimum. */
  couponProblem: CouponProblem | null;
  couponMinOrder: number | null;
  total: number;
}

const lineSelect = {
  quantity: true,
  painting: {
    select: {
      id: true,
      slug: true,
      titleEn: true,
      price: true,
      offerPrice: true,
      offerStartsAt: true,
      offerEndsAt: true,
      stock: true,
      widthCm: true,
      heightCm: true,
      material: true,
      isPublished: true,
      deletedAt: true,
      category: { select: { isActive: true, deletedAt: true } },
      images: { select: { url: true }, orderBy: { sortOrder: "asc" as const }, take: 1 },
    },
  },
} satisfies Prisma.CartItemSelect;

type Client = Pick<TransactionClient, "cart" | "address" | "order" | "coupon" | "$queryRaw">;

/** Paise the buyer must still pay at least: the payment gateway refuses less than ₹1. */
const MIN_PAYABLE = 100;

interface CouponResult {
  coupon: { id: string; code: string } | null;
  discount: number;
  problem: CouponProblem | null;
  minOrder: number | null;
}

/**
 * Checks an entered coupon against its rules and counts. With `lock` (inside the order
 * transaction) the coupon row is locked first, so two buyers cannot both take its last use.
 * A use is an order with the coupon that is not cancelled, so cancelling gives the use back.
 */
async function evaluateCoupon(
  client: Client,
  input: {
    userId: string;
    code: string;
    eligibleSubtotal: number;
    ceiling: number;
    lock: boolean;
    now: Date;
  },
): Promise<CouponResult> {
  const code = normalizeCouponCode(input.code);
  const coupon = await client.coupon.findUnique({ where: { code } });
  if (!coupon) return { coupon: null, discount: 0, problem: "notFound", minOrder: null };
  if (input.lock) {
    await client.$queryRaw`SELECT id FROM coupons WHERE id = ${coupon.id} FOR UPDATE`;
  }
  const notCancelled = { status: { not: "CANCELLED" as const } };
  const [totalUses, customerUses, previousOrders] = await Promise.all([
    client.order.count({ where: { couponId: coupon.id, ...notCancelled } }),
    client.order.count({ where: { couponId: coupon.id, userId: input.userId, ...notCancelled } }),
    // "First order": an unpaid attempt (PENDING) does not count, so a buyer whose payment
    // failed can still use a welcome coupon; the per-buyer limit stops two unpaid orders.
    client.order.count({
      where: { userId: input.userId, status: { notIn: ["CANCELLED", "PENDING"] } },
    }),
  ]);
  const problem = couponProblem(coupon, {
    now: input.now,
    eligibleSubtotal: input.eligibleSubtotal,
    hasPreviousOrder: previousOrders > 0,
    totalUses,
    customerUses,
  });
  if (problem) return { coupon: null, discount: 0, problem, minOrder: coupon.minOrder };
  return {
    coupon: { id: coupon.id, code: coupon.code },
    discount: couponDiscount(coupon, input.eligibleSubtotal, input.ceiling),
    problem: null,
    minOrder: coupon.minOrder,
  };
}

/** Server-side totals for the signed-in user's cart and one of their saved addresses. */
export async function computeQuote(
  client: Client,
  userId: string,
  addressId: string,
  settings: AllSettings,
  options: { couponCode?: string | undefined; lock?: boolean } = {},
): Promise<Quote & { address: Prisma.AddressGetPayload<object>; couponId: string | null }> {
  const address = await client.address.findFirst({ where: { id: addressId, userId } });
  if (!address) throw new AppError("NOT_FOUND", "Choose a delivery address.");

  const block = shippingBlock(settings, address.country);
  if (block) {
    throw new AppError(
      "CONFLICT",
      block === "international-off"
        ? "Sorry, we deliver only within India at the moment. Contact us on WhatsApp for international orders."
        : "Sorry, we do not deliver to this country yet. Contact us on WhatsApp.",
    );
  }

  const cart = await client.cart.findUnique({
    where: { userId },
    select: { items: { select: lineSelect, orderBy: { createdAt: "asc" } } },
  });
  const items = cart?.items ?? [];
  if (items.length === 0) throw new AppError("CONFLICT", "Your cart is empty.");

  const unavailable = items.filter(
    ({ painting: p, quantity }) =>
      !p.isPublished ||
      p.deletedAt ||
      !p.category.isActive ||
      p.category.deletedAt ||
      p.stock < quantity,
  );
  if (unavailable.length > 0) {
    // The customer's own unpaid order may be holding the painting: say so instead of "sold".
    const held = await client.order.findFirst({
      where: {
        userId,
        status: "PENDING",
        items: { some: { paintingId: { in: unavailable.map((item) => item.painting.id) } } },
      },
      select: { orderNumber: true },
    });
    if (held) {
      throw new AppError(
        "CONFLICT",
        `This painting is waiting in your unpaid order ${held.orderNumber}. Pay for that order or cancel it above.`,
      );
    }
    throw new AppError(
      "OUT_OF_STOCK",
      `Sorry, ${unavailable.map((item) => item.painting.titleEn.replace(/^\[Sample\]\s*/, "")).join(", ")} ${unavailable.length === 1 ? "was" : "were"} just sold. Remove ${unavailable.length === 1 ? "it" : "them"} from your cart to continue.`,
    );
  }

  const now = new Date();
  const lines: QuoteLine[] = items.map(({ painting: p, quantity }) => ({
    paintingId: p.id,
    slug: p.slug,
    title: p.titleEn,
    image: p.images[0]?.url ?? null,
    size: formatSize(Number(p.widthCm), Number(p.heightCm)),
    material: p.material,
    unitPrice: effectivePrice(p, now),
    listPrice: isOfferActive(p, now) ? p.price : null,
    quantity,
  }));
  const zone = zoneFor(address.country, address.state);
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const shipping = shippingCharge(settings, zone);

  // No coupon on paintings already on offer (owner decision 2026-10-18).
  const eligibleSubtotal = lines
    .filter((line) => line.listPrice === null)
    .reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const result: CouponResult = options.couponCode?.trim()
    ? await evaluateCoupon(client, {
        userId,
        code: options.couponCode,
        eligibleSubtotal,
        ceiling: subtotal + shipping - MIN_PAYABLE,
        lock: options.lock ?? false,
        now,
      })
    : { coupon: null, discount: 0, problem: null, minOrder: null };

  return {
    lines,
    zone,
    subtotal,
    shipping,
    discount: result.discount,
    coupon: result.coupon ? { code: result.coupon.code } : null,
    couponProblem: result.problem,
    couponMinOrder: result.problem === "minOrder" ? result.minOrder : null,
    total: subtotal + shipping - result.discount,
    address,
    couponId: result.coupon?.id ?? null,
  };
}

export async function getQuote(
  userId: string,
  addressId: string,
  couponCode?: string | undefined,
): Promise<Quote> {
  const result = await computeQuote(getPrisma(), userId, addressId, await readAllSettings(), {
    couponCode,
  });
  return {
    lines: result.lines,
    zone: result.zone,
    subtotal: result.subtotal,
    shipping: result.shipping,
    discount: result.discount,
    coupon: result.coupon,
    couponProblem: result.couponProblem,
    couponMinOrder: result.couponMinOrder,
    total: result.total,
  };
}

export interface PaymentStart {
  orderNumber: string;
  razorpayOrderId: string;
  amount: number;
  key: string;
  prefill: { name: string; email: string; phone: string };
}

/** The unpaid order a customer may still pay (under 30 minutes old), if any. */
export async function findOpenOrder(userId: string, now = new Date()) {
  return getPrisma().order.findFirst({
    where: {
      userId,
      status: "PENDING",
      paymentStatus: { in: ["PENDING", "FAILED"] },
      createdAt: { gt: new Date(now.getTime() - UNPAID_ORDER_TTL_MINUTES * 60_000) },
    },
    orderBy: { createdAt: "desc" },
    select: {
      orderNumber: true,
      total: true,
      createdAt: true,
      items: { select: { titleSnapshot: true } },
    },
  });
}

async function startGatewayPayment(order: {
  id: string;
  orderNumber: string;
  total: number;
}): Promise<{ razorpayOrderId: string; key: string }> {
  const gateway = getPaymentGateway();
  const gatewayOrder = await gateway.createOrder({
    amountPaise: order.total,
    receipt: order.orderNumber,
    notes: { order: order.orderNumber },
  });
  await getPrisma().$transaction(async (tx) => {
    // An earlier unfinished attempt is replaced by this one.
    await tx.payment.updateMany({
      where: { orderId: order.id, status: "PENDING", razorpayOrderId: { not: null } },
      data: { status: "FAILED", failureReason: "Replaced by a new payment attempt" },
    });
    const draft = await tx.payment.findFirst({
      where: { orderId: order.id, status: "PENDING", razorpayOrderId: null },
    });
    if (draft) {
      await tx.payment.update({
        where: { id: draft.id },
        data: { razorpayOrderId: gatewayOrder.id },
      });
    } else {
      await tx.payment.create({
        data: {
          orderId: order.id,
          kind: "FULL",
          status: "PENDING",
          amount: order.total,
          razorpayOrderId: gatewayOrder.id,
        },
      });
    }
  });
  return { razorpayOrderId: gatewayOrder.id, key: gatewayOrder.keyId };
}

async function prefillFor(userId: string, phone: string) {
  const user = await getPrisma().user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, email: true, phone: true },
  });
  return { name: user.name, email: user.email, phone: user.phone ?? phone };
}

/**
 * Places the order and opens a Razorpay order for it. In one transaction: totals from the
 * database, the `expectedTotal` guard, the order number, item snapshots, the conditional stock
 * decrement and a pending payment. The provider call happens after commit; if it fails the order
 * is cancelled at once and the paintings go back on sale.
 */
export async function placeOrder(
  userId: string,
  input: {
    addressId: string;
    expectedTotal: number;
    idempotencyKey: string;
    note?: string | undefined;
    couponCode?: string | undefined;
  },
): Promise<PaymentStart> {
  const gateway = getPaymentGateway();
  if (!gateway.isConfigured()) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Online payment is not set up yet. Please contact us on WhatsApp to order.",
    );
  }
  const settings = await readAllSettings();

  // A repeated click or a retried request returns the same order instead of a second one.
  const repeat = await getPrisma().order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: {
      id: true,
      userId: true,
      orderNumber: true,
      total: true,
      status: true,
      addressSnapshot: true,
    },
  });
  if (repeat) {
    if (repeat.userId !== userId || repeat.status !== "PENDING") {
      throw new AppError(
        "CONFLICT",
        "This checkout was already completed. Please reload the page.",
      );
    }
    const started = await startGatewayPayment(repeat);
    return {
      orderNumber: repeat.orderNumber,
      amount: repeat.total,
      ...started,
      prefill: await prefillFor(userId, (repeat.addressSnapshot as { phone: string }).phone),
    };
  }

  let order: { id: string; orderNumber: string; total: number; phone: string };
  try {
    order = await runTransaction(async (tx) => {
      const quote = await computeQuote(tx, userId, input.addressId, settings, {
        couponCode: input.couponCode,
        lock: true,
      });
      // A coupon the buyer saw applied may have expired or run out meanwhile: say so, charge nothing.
      if (quote.couponProblem) {
        throw new AppError("CONFLICT", "This coupon can no longer be used.", {
          fields: { couponCode: quote.couponProblem },
        });
      }
      if (quote.total !== input.expectedTotal) {
        throw new AppError(
          "CONFLICT",
          "The total changed (a price or the shipping charge was updated). Please check the new total and pay again.",
          {
            fields: { expectedTotal: String(quote.total) },
          },
        );
      }
      const orderNumber = await nextSequence(tx, "order");
      const a = quote.address;
      const created = await tx.order.create({
        data: {
          orderNumber,
          userId,
          status: "PENDING",
          paymentStatus: "PENDING",
          addressSnapshot: {
            fullName: a.fullName,
            phone: a.phone,
            line1: a.line1,
            line2: a.line2,
            city: a.city,
            state: a.state,
            pincode: a.pincode,
            country: a.country,
          },
          shippingZone: quote.zone,
          subtotal: quote.subtotal,
          shippingCharge: quote.shipping,
          discount: quote.discount,
          couponId: quote.couponId,
          couponCode: quote.coupon?.code ?? null,
          total: quote.total,
          customerNote: input.note || null,
          idempotencyKey: input.idempotencyKey,
          items: {
            create: quote.lines.map((line) => ({
              paintingId: line.paintingId,
              titleSnapshot: line.title,
              slugSnapshot: line.slug,
              imageSnapshot: line.image,
              sizeSnapshot: line.size,
              materialSnapshot: line.material,
              unitPrice: line.unitPrice,
              listPrice: line.listPrice,
              quantity: line.quantity,
            })),
          },
          payments: { create: { kind: "FULL", status: "PENDING", amount: quote.total } },
          history: {
            create: {
              toStatus: "PENDING",
              note: "Order created, waiting for payment",
              changedBy: "customer",
            },
          },
        },
        select: { id: true, orderNumber: true, total: true },
      });
      const missing = await takeStock(tx, {
        orderId: created.id,
        orderNumber,
        lines: quote.lines.map((line) => ({
          paintingId: line.paintingId,
          quantity: line.quantity,
        })),
      });
      if (missing.length > 0) {
        // Someone else bought it a moment ago: the whole transaction rolls back.
        throw new AppError(
          "OUT_OF_STOCK",
          "Sorry, a painting in your cart was just sold. Please check your cart.",
        );
      }
      return { ...created, phone: a.phone };
    });
  } catch (error) {
    if (isUniqueViolation(error, "idempotencyKey")) {
      throw new AppError(
        "CONFLICT",
        "This checkout is already being processed. Please wait a moment.",
      );
    }
    throw error;
  }

  try {
    const started = await startGatewayPayment(order);
    return {
      orderNumber: order.orderNumber,
      amount: order.total,
      ...started,
      prefill: await prefillFor(userId, order.phone),
    };
  } catch (error) {
    await cancelUnpaidOrder(order.id, "Payment could not be started", "system");
    throw error;
  }
}

/** "Pay now" for the customer's own unpaid order (under 30 minutes old): a fresh Razorpay order. */
export async function retryPayment(
  userId: string,
  orderNumber: string,
  now = new Date(),
): Promise<PaymentStart> {
  const order = await getPrisma().order.findFirst({
    where: { orderNumber, userId },
    select: {
      id: true,
      orderNumber: true,
      total: true,
      status: true,
      paymentStatus: true,
      createdAt: true,
      addressSnapshot: true,
    },
  });
  if (!order) throw new AppError("NOT_FOUND", "Order not found.");
  const expired = now.getTime() - order.createdAt.getTime() > UNPAID_ORDER_TTL_MINUTES * 60_000;
  if (order.status !== "PENDING" || order.paymentStatus === "PAID" || expired) {
    throw new AppError(
      "CONFLICT",
      expired
        ? "This order can no longer be paid. Please place a new order."
        : "This order does not need a payment.",
    );
  }
  const started = await startGatewayPayment(order);
  return {
    orderNumber: order.orderNumber,
    amount: order.total,
    ...started,
    prefill: await prefillFor(userId, (order.addressSnapshot as { phone: string }).phone),
  };
}

/**
 * Cancels an unpaid order and puts its paintings back on sale (customer "cancel", a failed start,
 * or the 30 minute job). Conditional on the order still being unpaid and PENDING, so a payment
 * that lands at the same moment wins. Returns whether it cancelled.
 */
export async function cancelUnpaidOrder(
  orderId: string,
  reason: string,
  changedBy: string,
): Promise<{ cancelled: boolean; slugs: string[] }> {
  return runTransaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING", paymentStatus: { in: ["PENDING", "FAILED"] } },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
    });
    if (updated.count === 0) return { cancelled: false, slugs: [] };
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { orderNumber: true },
    });
    const slugs = await restoreStock(tx, { orderId, orderNumber: order.orderNumber });
    await tx.payment.updateMany({
      where: { orderId, status: "PENDING" },
      data: { status: "FAILED", failureReason: reason },
    });
    await tx.orderStatusHistory.create({
      data: { orderId, fromStatus: "PENDING", toStatus: "CANCELLED", note: reason, changedBy },
    });
    return { cancelled: true, slugs };
  });
}

/** The customer gives up on their own unpaid order. */
export async function cancelOwnUnpaidOrder(
  userId: string,
  orderNumber: string,
): Promise<{ slugs: string[] }> {
  const order = await getPrisma().order.findFirst({
    where: { orderNumber, userId },
    select: { id: true },
  });
  if (!order) throw new AppError("NOT_FOUND", "Order not found.");
  const result = await cancelUnpaidOrder(
    order.id,
    "Cancelled by the customer before payment",
    "customer",
  );
  if (!result.cancelled)
    throw new AppError(
      "CONFLICT",
      "This order was already paid or closed. Please reload the page.",
    );
  return { slugs: result.slugs };
}
