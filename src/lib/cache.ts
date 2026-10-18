import { revalidatePath, revalidateTag } from "next/cache";

// Cache tags (docs/specs/14-performance-and-motion.md). Every admin mutation calls one of the
// helpers below, so the storefront shows the change on the next page load without a redeploy
// (06-admin-module.md, "Live update rule"). tests/db/admin-revalidation.test.ts checks each route.

export const CACHE_TAGS = {
  paintings: "paintings",
  painting: (slug: string) => `painting:${slug}`,
  categories: "categories",
  banners: "banners",
  media: "media",
  testimonials: "testimonials",
  /** Approved buyer reviews (painting pages and the home reviews section). */
  reviews: "reviews",
  settings: "settings",
  dashboard: "dashboard",
  blog: "blog",
  blogPost: (slug: string) => `blog:${slug}`,
} as const;

function revalidateHome(): void {
  // English home is "/", Hindi home is "/hi"; the layout covers every page below them.
  revalidatePath("/[locale]", "layout");
}

export function revalidatePaintings(slugs: readonly (string | null | undefined)[] = []): void {
  revalidateTag(CACHE_TAGS.paintings);
  for (const slug of new Set(slugs)) {
    if (slug) revalidateTag(CACHE_TAGS.painting(slug));
  }
  revalidateTag(CACHE_TAGS.dashboard);
  revalidateHome();
}

export function revalidateCategories(): void {
  revalidateTag(CACHE_TAGS.categories);
  // Painting cards and filters show category names.
  revalidateTag(CACHE_TAGS.paintings);
  revalidateHome();
}

export function revalidateBanners(): void {
  revalidateTag(CACHE_TAGS.banners);
  revalidateHome();
}

export function revalidateMedia(): void {
  revalidateTag(CACHE_TAGS.media);
  revalidateHome();
}

export function revalidateBlog(slugs: readonly (string | null | undefined)[] = []): void {
  revalidateTag(CACHE_TAGS.blog);
  for (const slug of new Set(slugs)) {
    if (slug) revalidateTag(CACHE_TAGS.blogPost(slug));
  }
  revalidateHome();
}

export function revalidateTestimonials(): void {
  revalidateTag(CACHE_TAGS.testimonials);
  revalidateHome();
}

/** A review was approved, hidden or deleted: its painting page and the home page change. */
export function revalidateReviews(slugs: readonly (string | null | undefined)[] = []): void {
  revalidateTag(CACHE_TAGS.reviews);
  for (const slug of new Set(slugs)) {
    if (slug) revalidateTag(CACHE_TAGS.painting(slug));
  }
  revalidateTag(CACHE_TAGS.dashboard);
  revalidateHome();
}

export function revalidateSettings(): void {
  revalidateTag(CACHE_TAGS.settings);
  revalidateTag(CACHE_TAGS.dashboard);
  revalidateHome();
}

export function revalidateDashboard(): void {
  revalidateTag(CACHE_TAGS.dashboard);
}
