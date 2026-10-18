import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { slugify, withSuffix } from "@/lib/slug";
import type { CategoryInput } from "@/lib/validations/content";
import { cleanupImages, removedUrls } from "@/services/images";
import { reorderRows } from "@/services/ordering";

// Categories and sub-categories (06-admin-module.md, module 5; one level, owner request
// 2026-10-18). Deleting is soft and blocked while paintings or sub-categories use the category.
// Switching a main category off switches its sub-categories off too, so none stays in the shop.

export interface AdminCategory {
  id: string;
  nameEn: string;
  nameHi: string | null;
  slug: string;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  paintingCount: number;
  parentId: string | null;
  parentName: string | null;
  childCount: number;
}

const NOT_FOUND = "This category does not exist or was deleted.";
const SLUG_TAKEN = "This web address (slug) is already used by another category.";
const LIVE = { deletedAt: null };

/** Main categories in order, each followed by its sub-categories in order. */
export function treeOrder<T extends { id: string; parentId: string | null }>(rows: T[]): T[] {
  const ids = new Set(rows.map((row) => row.id));
  const mains = rows.filter((row) => !row.parentId || !ids.has(row.parentId));
  return mains.flatMap((main) => [main, ...rows.filter((row) => row.parentId === main.id)]);
}

export async function listAdminCategories(): Promise<AdminCategory[]> {
  const rows = await getPrisma().category.findMany({
    where: LIVE,
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: {
      parent: { select: { nameEn: true } },
      _count: {
        select: { paintings: { where: { deletedAt: null } }, children: { where: LIVE } },
      },
    },
  });
  return treeOrder(rows).map((row) => ({
    id: row.id,
    nameEn: row.nameEn,
    nameHi: row.nameHi,
    slug: row.slug,
    imageUrl: row.imageUrl,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    paintingCount: row._count.paintings,
    parentId: row.parentId,
    parentName: row.parent?.nameEn ?? null,
    childCount: row._count.children,
  }));
}

/**
 * One level only: the parent must be a live main category, not the category itself, and a
 * category that has sub-categories cannot become one.
 */
async function assertParent(parentId: string | null, selfId?: string): Promise<void> {
  if (!parentId) return;
  const prisma = getPrisma();
  const field = (message: string) =>
    new AppError("VALIDATION_ERROR", message, { fields: { parentId: message } });
  if (parentId === selfId) throw field("A category cannot be inside itself.");
  const parent = await prisma.category.findFirst({ where: { id: parentId, ...LIVE } });
  if (!parent) throw field("Choose a main category from the list.");
  if (parent.parentId) {
    throw field("Sub-categories go only one level deep: choose a main category.");
  }
  if (selfId && (await prisma.category.count({ where: { parentId: selfId, ...LIVE } })) > 0) {
    throw field("This category has sub-categories, so it must stay a main category.");
  }
}

async function resolveSlug(input: CategoryInput, excludeId?: string): Promise<string> {
  const prisma = getPrisma();
  const taken = async (slug: string) =>
    (await prisma.category.count({
      where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    })) > 0;
  if (input.slug) {
    if (await taken(input.slug)) {
      throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
    }
    return input.slug;
  }
  const base = slugify(input.nameEn) || "category";
  for (let attempt = 1; attempt < 50; attempt += 1) {
    const candidate = withSuffix(base, attempt);
    if (!(await taken(candidate))) return candidate;
  }
  throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
}

function rethrowSlug(error: unknown): never {
  if (isUniqueViolation(error, "slug")) {
    throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
  }
  throw error;
}

export async function createCategory(input: CategoryInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  await assertParent(input.parentId);
  const slug = await resolveSlug(input);
  const last = await prisma.category.aggregate({ _max: { sortOrder: true } });
  return prisma.category
    .create({
      data: {
        nameEn: input.nameEn,
        nameHi: input.nameHi,
        slug,
        imageUrl: input.imageUrl,
        parentId: input.parentId,
        isActive: input.isActive,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
      },
      select: { id: true },
    })
    .catch(rethrowSlug);
}

export async function updateCategory(id: string, input: CategoryInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  const current = await prisma.category.findFirst({ where: { id, deletedAt: null } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  await assertParent(input.parentId, id);
  const slug = await resolveSlug({ ...input, slug: input.slug || current.slug }, id);
  const updated = await prisma.category
    .update({
      where: { id },
      data: {
        nameEn: input.nameEn,
        nameHi: input.nameHi,
        slug,
        imageUrl: input.imageUrl,
        parentId: input.parentId,
        isActive: input.isActive,
      },
      select: { id: true },
    })
    .catch(rethrowSlug);
  if (!input.isActive) await switchOffChildren(id);
  await cleanupImages(removedUrls([current.imageUrl], [input.imageUrl]));
  return updated;
}

/** A switched-off main category takes its sub-categories with it (they are switched on again by hand). */
async function switchOffChildren(id: string): Promise<void> {
  await getPrisma().category.updateMany({
    where: { parentId: id, ...LIVE },
    data: { isActive: false },
  });
}

export async function setCategoryActive(id: string, isActive: boolean): Promise<void> {
  const prisma = getPrisma();
  const updated = await prisma.category.updateMany({
    where: { id, deletedAt: null },
    data: { isActive },
  });
  if (updated.count === 0) throw new AppError("NOT_FOUND", NOT_FOUND);
  if (!isActive) await switchOffChildren(id);
}

export async function deleteCategory(id: string): Promise<void> {
  const prisma = getPrisma();
  const current = await prisma.category.findFirst({ where: { id, deletedAt: null } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  const children = await prisma.category.count({ where: { parentId: id, ...LIVE } });
  if (children > 0) {
    throw new AppError(
      "CONFLICT",
      `This category has ${children} sub-categor${children === 1 ? "y" : "ies"}. Move or delete ${children === 1 ? "it" : "them"} first, or switch the category off instead.`,
    );
  }
  const inUse = await prisma.painting.count({ where: { categoryId: id, deletedAt: null } });
  if (inUse > 0) {
    throw new AppError(
      "CONFLICT",
      `${inUse} painting${inUse === 1 ? " uses" : "s use"} this category. Move ${inUse === 1 ? "it" : "them"} to another category first, or hide the category instead.`,
    );
  }
  await prisma.category.update({
    where: { id },
    data: { deletedAt: new Date(), isActive: false },
  });
  await cleanupImages([current.imageUrl]);
}

export async function reorderCategories(ids: string[]): Promise<void> {
  await reorderRows("category", ids);
}
