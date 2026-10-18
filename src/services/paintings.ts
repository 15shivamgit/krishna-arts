import type { Prisma } from "@/generated/prisma/client";
import { runTransaction, type TransactionClient } from "@/lib/db-transaction";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import { isOfferActive } from "@/lib/pricing";
import { formatSize } from "@/lib/size";
import { slugify, withSuffix } from "@/lib/slug";
import type { AdminPaintingQuery, PaintingInput } from "@/lib/validations/painting";
import { cleanupImages, removedUrls } from "@/services/images";

// Admin side of paintings (06-admin-module.md, module 4). Deleting is always soft: a painting may
// sit in orders, carts and certificates. Every stock change writes a StockMovement.

export interface AdminPaintingRow {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string | null;
  categoryName: string;
  coverUrl: string | null;
  price: number;
  /** The offer price while an offer runs now, else null (list badge). */
  offerPrice: number | null;
  size: string;
  stock: number;
  isPublished: boolean;
  isFeatured: boolean;
  updatedAt: string;
}

export interface AdminPaintingImage {
  url: string;
  publicId: string | null;
  alt: string | null;
}

export interface AdminPainting {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string | null;
  categoryId: string;
  isPublished: boolean;
  isFeatured: boolean;
  price: number;
  offerPrice: number | null;
  offerStartsAt: string | null;
  offerEndsAt: string | null;
  stock: number;
  widthCm: number;
  heightCm: number;
  sizeNote: string | null;
  material: string;
  isFramed: boolean;
  weightGrams: number | null;
  dispatchDays: number;
  descriptionEn: string | null;
  descriptionHi: string | null;
  images: AdminPaintingImage[];
  tags: string[];
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: string;
  stockHistory: { change: number; reason: string; note: string | null; createdAt: string }[];
}

const listSelect = {
  id: true,
  slug: true,
  titleEn: true,
  titleHi: true,
  price: true,
  offerPrice: true,
  offerStartsAt: true,
  offerEndsAt: true,
  widthCm: true,
  heightCm: true,
  stock: true,
  isPublished: true,
  isFeatured: true,
  updatedAt: true,
  category: { select: { nameEn: true } },
  images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
} satisfies Prisma.PaintingSelect;

type ListRow = Prisma.PaintingGetPayload<{ select: typeof listSelect }>;

function toRow(row: ListRow): AdminPaintingRow {
  return {
    id: row.id,
    slug: row.slug,
    titleEn: row.titleEn,
    titleHi: row.titleHi,
    categoryName: row.category.nameEn,
    coverUrl: row.images[0]?.url ?? null,
    price: row.price,
    offerPrice: isOfferActive(row) ? row.offerPrice : null,
    size: formatSize(Number(row.widthCm), Number(row.heightCm)),
    stock: row.stock,
    isPublished: row.isPublished,
    isFeatured: row.isFeatured,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Published paintings by English title, for choosers such as the home "Artist's pick". */
export async function listPaintingChoices(): Promise<{ slug: string; title: string }[]> {
  const rows = await getPrisma().painting.findMany({
    where: { isPublished: true, deletedAt: null },
    orderBy: { titleEn: "asc" },
    select: { slug: true, titleEn: true, stock: true },
  });
  return rows.map((row) => ({
    slug: row.slug,
    title: row.stock > 0 ? row.titleEn : `${row.titleEn} (sold)`,
  }));
}

export async function listAdminPaintings(
  query: AdminPaintingQuery,
): Promise<Page<AdminPaintingRow>> {
  const where: Prisma.PaintingWhereInput = { deletedAt: null };
  if (query.search) {
    where.OR = [
      { titleEn: { contains: query.search } },
      { titleHi: { contains: query.search } },
      { slug: { contains: query.search.toLowerCase() } },
    ];
  }
  // A main category also lists its sub-categories' paintings.
  if (query.category)
    where.category = { OR: [{ id: query.category }, { parentId: query.category }] };
  if (query.stock === "available") where.stock = { gt: 0 };
  if (query.stock === "sold") where.stock = 0;
  if (query.published !== undefined) where.isPublished = query.published;
  if (query.featured !== undefined) where.isFeatured = query.featured;

  const rows = await getPrisma().painting.findMany({
    where,
    select: listSelect,
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  return { items: page.items.map(toRow), meta: page.meta };
}

export async function getAdminPainting(id: string): Promise<AdminPainting> {
  const row = await getPrisma().painting.findFirst({
    where: { id, deletedAt: null },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      tags: { orderBy: { sortOrder: "asc" }, select: { tag: { select: { slug: true } } } },
      stockMovements: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
  if (!row) throw new AppError("NOT_FOUND", "This painting does not exist or was deleted.");
  return {
    id: row.id,
    slug: row.slug,
    titleEn: row.titleEn,
    titleHi: row.titleHi,
    categoryId: row.categoryId,
    isPublished: row.isPublished,
    isFeatured: row.isFeatured,
    price: row.price,
    offerPrice: row.offerPrice,
    offerStartsAt: row.offerStartsAt?.toISOString() ?? null,
    offerEndsAt: row.offerEndsAt?.toISOString() ?? null,
    stock: row.stock,
    widthCm: Number(row.widthCm),
    heightCm: Number(row.heightCm),
    sizeNote: row.sizeNote,
    material: row.material,
    isFramed: row.isFramed,
    weightGrams: row.weightGrams,
    dispatchDays: row.dispatchDays,
    descriptionEn: row.descriptionEn,
    descriptionHi: row.descriptionHi,
    images: row.images.map((image) => ({
      url: image.url,
      publicId: image.publicId,
      alt: image.alt,
    })),
    tags: row.tags.map((item) => item.tag.slug),
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    updatedAt: row.updatedAt.toISOString(),
    stockHistory: row.stockMovements.map((movement) => ({
      change: movement.change,
      reason: movement.reason,
      note: movement.note,
      createdAt: movement.createdAt.toISOString(),
    })),
  };
}

const SLUG_TAKEN =
  "This web address (slug) is already used by another painting. Change it a little.";

/** The requested slug, or one generated from the English title with a free numeric suffix. */
async function resolveSlug(
  tx: TransactionClient,
  input: PaintingInput,
  excludeId?: string,
): Promise<string> {
  const taken = async (slug: string) =>
    (await tx.painting.count({
      where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    })) > 0;

  if (input.slug) {
    if (await taken(input.slug)) {
      throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
    }
    return input.slug;
  }
  const base = slugify(input.titleEn) || "painting";
  for (let attempt = 1; attempt < 50; attempt += 1) {
    const candidate = withSuffix(base, attempt);
    if (!(await taken(candidate))) return candidate;
  }
  throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
}

async function assertCategory(tx: TransactionClient, categoryId: string): Promise<void> {
  const category = await tx.category.findFirst({ where: { id: categoryId, deletedAt: null } });
  if (!category) {
    const message = "Choose a category from the list.";
    throw new AppError("VALIDATION_ERROR", message, { fields: { categoryId: message } });
  }
}

function paintingData(input: PaintingInput) {
  return {
    titleEn: input.titleEn,
    titleHi: input.titleHi,
    categoryId: input.categoryId,
    isPublished: input.isPublished,
    isFeatured: input.isFeatured,
    price: input.price,
    offerPrice: input.offerPrice,
    offerStartsAt: input.offerPrice === null ? null : input.offerStartsAt,
    offerEndsAt: input.offerPrice === null ? null : input.offerEndsAt,
    widthCm: input.widthCm,
    heightCm: input.heightCm,
    sizeNote: input.sizeNote,
    material: input.material,
    isFramed: input.isFramed,
    weightGrams: input.weightGrams,
    dispatchDays: input.dispatchDays,
    descriptionEn: input.descriptionEn,
    descriptionHi: input.descriptionHi,
    metaTitle: input.metaTitle,
    metaDescription: input.metaDescription,
  };
}

function imageRows(input: PaintingInput) {
  return input.images.map((image, index) => ({
    url: image.url,
    publicId: image.publicId,
    alt: image.alt,
    sortOrder: index,
  }));
}

/** Replaces a painting's hashtags (creating tags that do not exist yet), in the given order. */
async function saveTags(tx: TransactionClient, paintingId: string, tags: string[]): Promise<void> {
  await tx.paintingTag.deleteMany({ where: { paintingId } });
  for (const [index, slug] of tags.entries()) {
    const tag = await tx.tag.upsert({ where: { slug }, create: { slug }, update: {} });
    await tx.paintingTag.create({ data: { paintingId, tagId: tag.id, sortOrder: index } });
  }
}

function rethrowSlug(error: unknown): never {
  if (isUniqueViolation(error, "slug")) {
    throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
  }
  throw error;
}

export async function createPainting(
  input: PaintingInput,
  adminId: string,
): Promise<{ id: string; slug: string }> {
  return runTransaction(async (tx) => {
    await assertCategory(tx, input.categoryId);
    const slug = await resolveSlug(tx, input);
    const painting = await tx.painting.create({
      data: {
        ...paintingData(input),
        slug,
        stock: input.stock,
        images: { create: imageRows(input) },
        ...(input.stock > 0
          ? {
              stockMovements: {
                create: { change: input.stock, reason: "INITIAL", note: "Added in admin", adminId },
              },
            }
          : {}),
      },
      select: { id: true, slug: true },
    });
    await saveTags(tx, painting.id, input.tags);
    return painting;
  }).catch(rethrowSlug);
}

const CHANGED_ELSEWHERE =
  "Someone else changed this painting while you were editing. Reload the page to see their changes.";

export async function updatePainting(
  id: string,
  input: PaintingInput,
  adminId: string,
): Promise<{ id: string; slug: string; previousSlug: string }> {
  let removed: string[] = [];
  const result = await runTransaction(async (tx) => {
    const current = await tx.painting.findFirst({
      where: { id, deletedAt: null },
      select: { slug: true, stock: true, updatedAt: true, images: { select: { url: true } } },
    });
    if (!current) throw new AppError("NOT_FOUND", "This painting does not exist or was deleted.");
    if (
      input.expectedUpdatedAt &&
      new Date(input.expectedUpdatedAt).getTime() !== current.updatedAt.getTime()
    ) {
      throw new AppError("CONFLICT", CHANGED_ELSEWHERE);
    }
    await assertCategory(tx, input.categoryId);
    const slug = await resolveSlug(tx, { ...input, slug: input.slug || current.slug }, id);

    await tx.paintingImage.deleteMany({ where: { paintingId: id } });
    const painting = await tx.painting.update({
      where: { id },
      data: {
        ...paintingData(input),
        slug,
        stock: input.stock,
        images: { create: imageRows(input) },
      },
      select: { id: true, slug: true },
    });
    await saveTags(tx, id, input.tags);
    if (input.stock !== current.stock) {
      await tx.stockMovement.create({
        data: {
          paintingId: id,
          change: input.stock - current.stock,
          reason: "ADJUSTMENT",
          note: "Changed in the painting form",
          adminId,
        },
      });
    }
    removed = removedUrls(
      current.images.map((image) => image.url),
      input.images.map((image) => image.url),
    );
    return { ...painting, previousSlug: current.slug };
  }).catch(rethrowSlug);

  await cleanupImages(removed);
  return result;
}

export async function togglePainting(
  id: string,
  patch: { isPublished?: boolean | undefined; isFeatured?: boolean | undefined },
): Promise<{ slug: string; isPublished: boolean; isFeatured: boolean }> {
  const prisma = getPrisma();
  const current = await prisma.painting.findFirst({
    where: { id, deletedAt: null },
    select: { _count: { select: { images: true } } },
  });
  if (!current) throw new AppError("NOT_FOUND", "This painting does not exist or was deleted.");
  if (patch.isPublished && current._count.images === 0) {
    throw new AppError("VALIDATION_ERROR", "Add at least one image before publishing.");
  }
  return prisma.painting.update({
    where: { id },
    data: {
      ...(patch.isPublished !== undefined ? { isPublished: patch.isPublished } : {}),
      ...(patch.isFeatured !== undefined ? { isFeatured: patch.isFeatured } : {}),
    },
    select: { slug: true, isPublished: true, isFeatured: true },
  });
}

/**
 * Soft delete: hidden everywhere, kept for orders and certificates. The slug becomes
 * "<slug>-deleted-<id>" so the web address can be used by a new painting (03-data-model.md).
 * Returns the old slug, whose page must be revalidated.
 */
export async function deletePainting(id: string): Promise<{ slug: string }> {
  const prisma = getPrisma();
  const current = await prisma.painting.findFirst({ where: { id, deletedAt: null } });
  if (!current) throw new AppError("NOT_FOUND", "This painting does not exist or was deleted.");
  const suffix = `-deleted-${id}`;
  await prisma.painting.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      isPublished: false,
      isFeatured: false,
      slug: `${current.slug.slice(0, 160 - suffix.length)}${suffix}`,
    },
  });
  return { slug: current.slug };
}

export type StockChange =
  { action: "sold"; note: string } | { action: "adjust"; stock: number; note: string | null };

/** "Mark sold" (sold at a mela or in person) or a manual stock correction. */
export async function changePaintingStock(
  id: string,
  change: StockChange,
  adminId: string,
): Promise<{ slug: string; stock: number }> {
  return runTransaction(async (tx) => {
    const current = await tx.painting.findFirst({
      where: { id, deletedAt: null },
      select: { slug: true, stock: true },
    });
    if (!current) throw new AppError("NOT_FOUND", "This painting does not exist or was deleted.");
    const target = change.action === "sold" ? 0 : change.stock;
    if (change.action === "sold" && current.stock === 0) {
      throw new AppError("CONFLICT", "This painting is already marked as sold.");
    }
    if (target === current.stock) return { slug: current.slug, stock: current.stock };

    // Conditional update: if an order took the painting a moment ago, this fails instead of
    // silently overwriting the new stock.
    const updated = await tx.painting.updateMany({
      where: { id, stock: current.stock },
      data: { stock: target },
    });
    if (updated.count === 0) {
      throw new AppError("CONFLICT", "The stock changed a moment ago. Reload and try again.");
    }
    await tx.stockMovement.create({
      data: {
        paintingId: id,
        change: target - current.stock,
        reason: change.action === "sold" ? "SOLD_OFFLINE" : "ADJUSTMENT",
        note: change.note,
        adminId,
      },
    });
    return { slug: current.slug, stock: target };
  });
}
