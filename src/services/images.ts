import { destroyImage, publicIdFromUrl } from "@/lib/cloudinary";
import { getPrisma } from "@/lib/prisma";
import { SETTING_KEYS } from "@/lib/settings-schema";

// Removing an image from a painting, blog post, category, banner, media item, testimonial or setting deletes
// it from Cloudinary when nothing else still shows it (06-admin-module.md, module 4). Only images
// we uploaded (our Cloudinary folder) are ever deleted; pasted links and site paths are left alone.

/** True when any row or setting still references the image (by URL or Cloudinary public id). */
export async function isImageInUse(url: string, publicId: string): Promise<boolean> {
  const prisma = getPrisma();
  const [paintings, blog, categories, banners, media, testimonials, settings] = await Promise.all([
    prisma.paintingImage.count({ where: { OR: [{ url }, { publicId }] } }),
    prisma.blogImage.count({ where: { OR: [{ url }, { publicId }] } }),
    prisma.category.count({ where: { imageUrl: url } }),
    prisma.banner.count({ where: { OR: [{ imageUrl: url }, { mobileImageUrl: url }] } }),
    prisma.mediaItem.count({ where: { imageUrl: url } }),
    prisma.testimonial.count({ where: { photoUrl: url } }),
    prisma.setting.findMany({ where: { key: { in: [...SETTING_KEYS] } }, select: { value: true } }),
  ]);
  if (paintings + blog + categories + banners + media + testimonials > 0) return true;
  return settings.some((row) => JSON.stringify(row.value).includes(publicId));
}

/** Best effort, after the database change has committed. Never throws. */
export async function cleanupImages(urls: readonly (string | null | undefined)[]): Promise<void> {
  for (const url of new Set(urls)) {
    if (!url) continue;
    const publicId = publicIdFromUrl(url);
    if (!publicId) continue;
    try {
      if (!(await isImageInUse(url, publicId))) await destroyImage(publicId);
    } catch (error) {
      console.error("[images] cleanup failed:", error instanceof Error ? error.message : "unknown");
    }
  }
}

/** URLs present in `before` but not in `after`. */
export function removedUrls(
  before: readonly (string | null | undefined)[],
  after: readonly (string | null | undefined)[],
): string[] {
  const keep = new Set(after.filter(Boolean));
  return before.filter((url): url is string => Boolean(url) && !keep.has(url as string));
}
