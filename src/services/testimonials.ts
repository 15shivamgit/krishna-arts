import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import type { TestimonialInput } from "@/lib/validations/content";
import { cleanupImages, removedUrls } from "@/services/images";
import { reorderRows } from "@/services/ordering";

// Customer words entered by the owners (06-admin-module.md, module 8). The home page shows the
// section only when at least one is published.

export interface AdminTestimonial {
  id: string;
  name: string;
  city: string | null;
  quoteEn: string;
  quoteHi: string | null;
  photoUrl: string | null;
  homePhotoUrl: string | null;
  rating: number | null;
  isPublished: boolean;
  sortOrder: number;
}

const NOT_FOUND = "This testimonial does not exist or was deleted.";

export async function listAdminTestimonials(): Promise<AdminTestimonial[]> {
  const rows = await getPrisma().testimonial.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    city: row.city,
    quoteEn: row.quoteEn,
    quoteHi: row.quoteHi,
    photoUrl: row.photoUrl,
    homePhotoUrl: row.homePhotoUrl,
    rating: row.rating,
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
  }));
}

export async function createTestimonial(input: TestimonialInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  const last = await prisma.testimonial.aggregate({ _max: { sortOrder: true } });
  return prisma.testimonial.create({
    data: { ...input, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    select: { id: true },
  });
}

export async function updateTestimonial(
  id: string,
  input: TestimonialInput,
): Promise<{ id: string }> {
  const prisma = getPrisma();
  const current = await prisma.testimonial.findUnique({ where: { id } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  const updated = await prisma.testimonial.update({
    where: { id },
    data: input,
    select: { id: true },
  });
  await cleanupImages(
    removedUrls([current.photoUrl, current.homePhotoUrl], [input.photoUrl, input.homePhotoUrl]),
  );
  return updated;
}

export async function setTestimonialPublished(id: string, isPublished: boolean): Promise<void> {
  const updated = await getPrisma().testimonial.updateMany({
    where: { id },
    data: { isPublished },
  });
  if (updated.count === 0) throw new AppError("NOT_FOUND", NOT_FOUND);
}

export async function deleteTestimonial(id: string): Promise<void> {
  const prisma = getPrisma();
  const current = await prisma.testimonial.findUnique({ where: { id } });
  if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
  await prisma.testimonial.delete({ where: { id } });
  await cleanupImages([current.photoUrl, current.homePhotoUrl]);
}

export async function reorderTestimonials(ids: string[]): Promise<void> {
  await reorderRows("testimonial", ids);
}
