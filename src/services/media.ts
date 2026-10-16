import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import type { MediaInput } from "@/lib/validations/content";
import { cleanupImages, removedUrls } from "@/services/images";
import { reorderRows } from "@/services/ordering";

// News, mela and visit items for the About page and "As seen in" (06-admin-module.md, module 7).

export interface AdminMediaItem {
  id: string;
  type: "NEWS" | "MELA" | "VISIT";
  titleEn: string;
  titleHi: string | null;
  url: string | null;
  imageUrl: string | null;
  /** "2026-03-14" */
  date: string | null;
  isPublished: boolean;
  sortOrder: number;
}

const NOT_FOUND = "This item does not exist or was deleted.";

export async function listAdminMedia(): Promise<AdminMediaItem[]> {
  const rows = await getPrisma().mediaItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    titleEn: row.titleEn,
    titleHi: row.titleHi,
    url: row.url,
    imageUrl: row.imageUrl,
    date: row.date ? row.date.toISOString().slice(0, 10) : null,
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
  }));
}

export async function createMediaItem(input: MediaInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  const last = await prisma.mediaItem.aggregate({ _max: { sortOrder: true } });
  return prisma.mediaItem.create({
    data: { ...input, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    select: { id: true },
  });
}

export async function updateMediaItem(id: string, input: MediaInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  const current = await prisma.mediaItem.findUnique({ where: { id } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  const updated = await prisma.mediaItem.update({
    where: { id },
    data: input,
    select: { id: true },
  });
  await cleanupImages(removedUrls([current.imageUrl], [input.imageUrl]));
  return updated;
}

export async function setMediaPublished(id: string, isPublished: boolean): Promise<void> {
  const updated = await getPrisma().mediaItem.updateMany({ where: { id }, data: { isPublished } });
  if (updated.count === 0) throw new AppError("NOT_FOUND", NOT_FOUND);
}

export async function deleteMediaItem(id: string): Promise<void> {
  const prisma = getPrisma();
  const current = await prisma.mediaItem.findUnique({ where: { id } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  await prisma.mediaItem.delete({ where: { id } });
  await cleanupImages([current.imageUrl]);
}

export async function reorderMedia(ids: string[]): Promise<void> {
  await reorderRows("mediaItem", ids);
}
