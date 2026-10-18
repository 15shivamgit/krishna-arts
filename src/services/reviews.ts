import { unstable_cache } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { withBuildFallback } from "@/lib/build-phase";
import { CACHE_TAGS, revalidateDashboard, revalidateReviews } from "@/lib/cache";
import { isReviewImageUrl } from "@/lib/cloudinary";
import { sendEmail, templateContext } from "@/lib/email";
import { reviewAlertEmail } from "@/lib/email/order-templates";
import { AppError } from "@/lib/errors";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import type { ReviewInput, ReviewStatus } from "@/lib/validations/review";
import { readAllSettings } from "@/services/settings";

// Painting reviews (owner request 2026-10-18). Only a buyer whose order with the painting was
// delivered may write one, once per painting (writing again edits it). Every new or edited review
// waits for the owners: only APPROVED reviews reach the painting page and the home page. The
// public sees "Asha D., Patna", never the full name or email.

const NOT_FOUND = "This review does not exist or was deleted.";
/** Reviews listed on a painting page (the average counts all of them). */
export const PAINTING_REVIEWS_LIMIT = 20;
const REVALIDATE = 300;

/** "Asha Devi Sharma" -> "Asha S."; a single name stays as it is. */
export function publicName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "Buyer";
  const first = words[0]!.slice(0, 40);
  if (words.length === 1) return first;
  return `${first} ${Array.from(words[words.length - 1]!)[0]!.toUpperCase()}.`;
}

function notAllowed(): AppError {
  return new AppError("FORBIDDEN", "Only buyers whose painting was delivered can review it.", {
    fields: { _: "validation.reviewNotAllowed" },
  });
}

// ---------- Customer ----------

export interface MyReview {
  id: string;
  paintingId: string;
  rating: number;
  body: string;
  photoUrl: string | null;
  status: ReviewStatus;
}

/** The customer's own reviews of the given paintings, by painting id (order page). */
export async function myReviews(
  userId: string,
  paintingIds: readonly string[],
): Promise<Record<string, MyReview>> {
  if (paintingIds.length === 0) return {};
  const rows = await getPrisma().review.findMany({
    where: { userId, paintingId: { in: [...paintingIds] } },
    select: { id: true, paintingId: true, rating: true, body: true, photoUrl: true, status: true },
  });
  return Object.fromEntries(rows.map((row) => [row.paintingId, row]));
}

/**
 * Writes or edits the customer's review of a painting they received. `orderItemId` is the proof:
 * it must be a line of their own DELIVERED order. An edit goes back to PENDING (and off the
 * website) until the owners approve it again; the owners get an email either way.
 */
export async function submitReview(
  userId: string,
  input: ReviewInput,
  now = new Date(),
): Promise<MyReview> {
  if (input.photoUrl && !isReviewImageUrl(input.photoUrl)) {
    throw new AppError("VALIDATION_ERROR", "Upload the photo again.", {
      fields: { photoUrl: "validation.imagesUpload" },
    });
  }
  const prisma = getPrisma();
  const item = await prisma.orderItem.findFirst({
    where: { id: input.orderItemId, order: { userId, status: "DELIVERED" } },
    select: {
      id: true,
      paintingId: true,
      titleSnapshot: true,
      painting: { select: { slug: true } },
      order: {
        select: { addressSnapshot: true, user: { select: { name: true, email: true } } },
      },
    },
  });
  if (!item) throw notAllowed();

  const existing = await prisma.review.findUnique({
    where: { userId_paintingId: { userId, paintingId: item.paintingId } },
    select: { id: true, status: true },
  });
  const content = {
    rating: input.rating,
    body: input.body,
    photoUrl: input.photoUrl,
    status: "PENDING" as const,
    approvedAt: null,
  };
  const select = {
    id: true,
    paintingId: true,
    rating: true,
    body: true,
    photoUrl: true,
    status: true,
  } as const;
  const city = (item.order.addressSnapshot as { city?: unknown } | null)?.city;
  const saved = existing
    ? await prisma.review.update({ where: { id: existing.id }, data: content, select })
    : await prisma.review.create({
        data: {
          ...content,
          paintingId: item.paintingId,
          userId,
          orderItemId: item.id,
          displayName: publicName(item.order.user.name),
          city: typeof city === "string" && city.trim() ? city.trim().slice(0, 100) : null,
          createdAt: now,
        },
        select,
      });

  // An approved review that was edited leaves the website until it is approved again.
  if (existing?.status === "APPROVED") revalidateReviews([item.painting.slug]);
  else revalidateDashboard();

  const ctx = templateContext();
  for (const to of (await readAllSettings())["notify.adminEmails"]) {
    await sendEmail(
      reviewAlertEmail(ctx, {
        to,
        customer: `${item.order.user.name} (${item.order.user.email})`,
        painting: item.titleSnapshot.replace(/^\[Sample\]\s*/, ""),
        rating: input.rating,
        body: input.body,
        hasPhoto: Boolean(input.photoUrl),
        edited: Boolean(existing),
        adminUrl: `${ctx.siteUrl}/admin/reviews`,
      }),
    );
  }
  return saved;
}

// ---------- Public ----------

export interface PublicReview {
  id: string;
  rating: number;
  body: string;
  photoUrl: string | null;
  name: string;
  city: string | null;
  createdAt: string;
}

export interface PaintingReviews {
  /** Approved reviews only; 0 when there are none. */
  count: number;
  /** Average stars rounded to one decimal, null without reviews. */
  average: number | null;
  items: PublicReview[];
}

const publicSelect = {
  id: true,
  rating: true,
  body: true,
  photoUrl: true,
  displayName: true,
  city: true,
  createdAt: true,
} as const;

function toPublic(row: Prisma.ReviewGetPayload<{ select: typeof publicSelect }>): PublicReview {
  return {
    id: row.id,
    rating: row.rating,
    body: row.body,
    photoUrl: row.photoUrl,
    name: row.displayName,
    city: row.city,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function readPaintingReviews(paintingId: string): Promise<PaintingReviews> {
  const prisma = getPrisma();
  const where = { paintingId, status: "APPROVED" as const };
  const [stats, rows] = await Promise.all([
    prisma.review.aggregate({ where, _count: { _all: true }, _avg: { rating: true } }),
    prisma.review.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: PAINTING_REVIEWS_LIMIT,
      select: publicSelect,
    }),
  ]);
  const average = stats._avg.rating;
  return {
    count: stats._count._all,
    average: average === null ? null : Math.round(average * 10) / 10,
    items: rows.map(toPublic),
  };
}

/** Cached with the painting page; approving, hiding or deleting a review revalidates both. */
export function getPaintingReviews(slug: string, paintingId: string): Promise<PaintingReviews> {
  return unstable_cache(
    () =>
      withBuildFallback(() => readPaintingReviews(paintingId), {
        count: 0,
        average: null,
        items: [],
      } as PaintingReviews),
    ["painting-reviews", paintingId],
    { tags: [CACHE_TAGS.reviews, CACHE_TAGS.painting(slug)], revalidate: REVALIDATE },
  )();
}

export interface HomeReview extends PublicReview {
  painting: { slug: string; titleEn: string; titleHi: string | null };
}

/** Newest approved reviews of paintings still on the website (home reviews section). */
export async function readLatestReviews(limit: number): Promise<HomeReview[]> {
  const rows = await getPrisma().review.findMany({
    where: {
      status: "APPROVED",
      // Same as PUBLIC_PAINTING in services/catalog.ts (which imports this file).
      painting: {
        isPublished: true,
        deletedAt: null,
        category: { isActive: true, deletedAt: null },
      },
    },
    orderBy: [{ approvedAt: "desc" }, { id: "desc" }],
    take: limit,
    select: {
      ...publicSelect,
      painting: { select: { slug: true, titleEn: true, titleHi: true } },
    },
  });
  return rows.map((row) => ({ ...toPublic(row), painting: row.painting }));
}

// ---------- Admin ----------

export interface AdminReview {
  id: string;
  rating: number;
  body: string;
  photoUrl: string | null;
  status: ReviewStatus;
  displayName: string;
  city: string | null;
  customer: { name: string; email: string };
  painting: { title: string; slug: string };
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
}

export async function listAdminReviews(query: {
  status: ReviewStatus;
  cursor?: string | undefined;
  limit: number;
}): Promise<Page<AdminReview>> {
  const rows = await getPrisma().review.findMany({
    where: { status: query.status },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    ...pageArgs(query),
    include: {
      user: { select: { name: true, email: true } },
      painting: { select: { titleEn: true, slug: true } },
      orderItem: { select: { order: { select: { orderNumber: true } } } },
    },
  });
  const page = toPage(rows, query.limit);
  return {
    items: page.items.map((row) => ({
      id: row.id,
      rating: row.rating,
      body: row.body,
      photoUrl: row.photoUrl,
      status: row.status,
      displayName: row.displayName,
      city: row.city,
      customer: row.user,
      painting: { title: row.painting.titleEn, slug: row.painting.slug },
      orderNumber: row.orderItem.order.orderNumber,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    meta: page.meta,
  };
}

/** Approve (shows on the website) or reject (hidden). Returns the painting slug to revalidate. */
export async function setReviewStatus(
  id: string,
  status: Exclude<ReviewStatus, "PENDING">,
  now = new Date(),
): Promise<{ slug: string }> {
  const prisma = getPrisma();
  const current = await prisma.review.findUnique({
    where: { id },
    select: { painting: { select: { slug: true } } },
  });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  await prisma.review.update({
    where: { id },
    data: { status, approvedAt: status === "APPROVED" ? now : null },
  });
  return { slug: current.painting.slug };
}

export async function deleteReview(id: string): Promise<{ slug: string }> {
  const prisma = getPrisma();
  const current = await prisma.review.findUnique({
    where: { id },
    select: { painting: { select: { slug: true } } },
  });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  await prisma.review.delete({ where: { id } });
  return { slug: current.painting.slug };
}
