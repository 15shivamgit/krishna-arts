import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { slugify, withSuffix } from "@/lib/slug";
import type { CategoryInput } from "@/lib/validations/content";
import { cleanupImages, removedUrls } from "@/services/images";
import { reorderRows } from "@/services/ordering";

// Flat list of categories (06-admin-module.md, module 5). Deleting is soft and blocked while
// paintings still use the category.

export interface AdminCategory {
  id: string;
  nameEn: string;
  nameHi: string | null;
  slug: string;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  paintingCount: number;
}

const NOT_FOUND = "This category does not exist or was deleted.";
const SLUG_TAKEN = "This web address (slug) is already used by another category.";

export async function listAdminCategories(): Promise<AdminCategory[]> {
  const rows = await getPrisma().category.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { _count: { select: { paintings: { where: { deletedAt: null } } } } },
  });
  return rows.map((row) => ({
    id: row.id,
    nameEn: row.nameEn,
    nameHi: row.nameHi,
    slug: row.slug,
    imageUrl: row.imageUrl,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    paintingCount: row._count.paintings,
  }));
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
  const slug = await resolveSlug(input);
  const last = await prisma.category.aggregate({ _max: { sortOrder: true } });
  return prisma.category
    .create({
      data: {
        nameEn: input.nameEn,
        nameHi: input.nameHi,
        slug,
        imageUrl: input.imageUrl,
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
  const slug = await resolveSlug({ ...input, slug: input.slug || current.slug }, id);
  const updated = await prisma.category
    .update({
      where: { id },
      data: {
        nameEn: input.nameEn,
        nameHi: input.nameHi,
        slug,
        imageUrl: input.imageUrl,
        isActive: input.isActive,
      },
      select: { id: true },
    })
    .catch(rethrowSlug);
  await cleanupImages(removedUrls([current.imageUrl], [input.imageUrl]));
  return updated;
}

export async function setCategoryActive(id: string, isActive: boolean): Promise<void> {
  const prisma = getPrisma();
  const updated = await prisma.category.updateMany({
    where: { id, deletedAt: null },
    data: { isActive },
  });
  if (updated.count === 0) throw new AppError("NOT_FOUND", NOT_FOUND);
}

export async function deleteCategory(id: string): Promise<void> {
  const prisma = getPrisma();
  const current = await prisma.category.findFirst({ where: { id, deletedAt: null } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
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
