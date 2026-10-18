import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { MAX_ACTIVE_BANNERS, type BannerInput } from "@/lib/validations/content";
import { cleanupImages, removedUrls } from "@/services/images";
import { reorderRows } from "@/services/ordering";

// Home hero banners (06-admin-module.md, module 6). At most three are active at a time.

export interface AdminBanner {
  id: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  titleEn: string | null;
  titleHi: string | null;
  subtitleEn: string | null;
  subtitleHi: string | null;
  ctaLabelEn: string | null;
  ctaLabelHi: string | null;
  ctaHref: string | null;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  sortOrder: number;
}

const NOT_FOUND = "This banner does not exist or was deleted.";
const TOO_MANY = `Only ${MAX_ACTIVE_BANNERS} banners can be active at once. Turn another banner off first.`;

export async function listAdminBanners(): Promise<AdminBanner[]> {
  const rows = await getPrisma().banner.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    imageUrl: row.imageUrl,
    mobileImageUrl: row.mobileImageUrl,
    titleEn: row.titleEn,
    titleHi: row.titleHi,
    subtitleEn: row.subtitleEn,
    subtitleHi: row.subtitleHi,
    ctaLabelEn: row.ctaLabelEn,
    ctaLabelHi: row.ctaLabelHi,
    ctaHref: row.ctaHref,
    isActive: row.isActive,
    startsAt: row.startsAt?.toISOString() ?? null,
    endsAt: row.endsAt?.toISOString() ?? null,
    sortOrder: row.sortOrder,
  }));
}

async function assertActiveRoom(excludeId?: string): Promise<void> {
  const active = await getPrisma().banner.count({
    where: { isActive: true, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
  });
  if (active >= MAX_ACTIVE_BANNERS) {
    throw new AppError("VALIDATION_ERROR", TOO_MANY, { fields: { isActive: TOO_MANY } });
  }
}

export async function createBanner(input: BannerInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  if (input.isActive) await assertActiveRoom();
  const last = await prisma.banner.aggregate({ _max: { sortOrder: true } });
  return prisma.banner.create({
    data: { ...input, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    select: { id: true },
  });
}

export async function updateBanner(id: string, input: BannerInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  const current = await prisma.banner.findUnique({ where: { id } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  if (input.isActive && !current.isActive) await assertActiveRoom(id);
  const updated = await prisma.banner.update({ where: { id }, data: input, select: { id: true } });
  await cleanupImages(
    removedUrls([current.imageUrl, current.mobileImageUrl], [input.imageUrl, input.mobileImageUrl]),
  );
  return updated;
}

export async function setBannerActive(id: string, isActive: boolean): Promise<void> {
  const prisma = getPrisma();
  const current = await prisma.banner.findUnique({ where: { id }, select: { isActive: true } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  if (isActive && !current.isActive) await assertActiveRoom(id);
  await prisma.banner.update({ where: { id }, data: { isActive } });
}

export async function deleteBanner(id: string): Promise<void> {
  const prisma = getPrisma();
  const current = await prisma.banner.findUnique({ where: { id } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  await prisma.banner.delete({ where: { id } });
  await cleanupImages([current.imageUrl, current.mobileImageUrl]);
}

export async function reorderBanners(ids: string[]): Promise<void> {
  await reorderRows("banner", ids);
}
