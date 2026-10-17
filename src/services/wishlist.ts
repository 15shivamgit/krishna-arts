import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import {
  cardSelect,
  PUBLIC_PAINTING,
  toCard,
  type Locale,
  type PaintingCard,
} from "@/services/catalog";

// Wishlist (from Kratavo, 07-pages.md): signed-in customers save paintings with the heart button.
// Only public paintings can be saved; a saved painting that is sold stays in the list with its
// "Sold" badge, and one that is hidden later simply disappears from it.

export const MAX_WISHLIST = 200;

export async function listWishlistIds(userId: string): Promise<string[]> {
  const rows = await getPrisma().wishlistItem.findMany({
    where: { userId, painting: PUBLIC_PAINTING },
    select: { paintingId: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => row.paintingId);
}

export async function listWishlist(userId: string, locale: Locale): Promise<PaintingCard[]> {
  const rows = await getPrisma().wishlistItem.findMany({
    where: { userId, painting: PUBLIC_PAINTING },
    select: { painting: { select: cardSelect } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => toCard(row.painting, locale));
}

export async function addToWishlist(userId: string, paintingId: string): Promise<void> {
  const prisma = getPrisma();
  const painting = await prisma.painting.findFirst({
    where: { id: paintingId, ...PUBLIC_PAINTING },
    select: { id: true },
  });
  if (!painting) throw new AppError("NOT_FOUND", "This painting is no longer available.");
  if ((await prisma.wishlistItem.count({ where: { userId } })) >= MAX_WISHLIST) {
    throw new AppError(
      "CONFLICT",
      `Your wishlist is full (${MAX_WISHLIST} paintings). Remove one to save another.`,
    );
  }
  // Saving twice (two taps, two tabs) is harmless.
  await prisma.wishlistItem.upsert({
    where: { userId_paintingId: { userId, paintingId } },
    create: { userId, paintingId },
    update: {},
  });
}

export async function removeFromWishlist(userId: string, paintingId: string): Promise<void> {
  await getPrisma().wishlistItem.deleteMany({ where: { userId, paintingId } });
}

/** What the header needs after the page loads: who is signed in and their saved paintings. */
export interface Viewer {
  user: { name: string; image: string | null } | null;
  wishlist: string[];
}

export async function getViewer(userId: string | null): Promise<Viewer> {
  if (!userId) return { user: null, wishlist: [] };
  const [user, wishlist] = await Promise.all([
    getPrisma().user.findUnique({ where: { id: userId }, select: { name: true, image: true } }),
    listWishlistIds(userId),
  ]);
  return { user: user ? { name: user.name, image: user.image } : null, wishlist };
}
