// Image source rules for the storefront (from Kratavo, 14-performance-and-motion.md, Images):
// - Cloudinary images are resized on Cloudinary's CDN (f_auto, q_auto, width per device).
// - Site files (/placeholders, /brand) go through the Next.js optimizer.
// - Any other https host (an owner-pasted link) renders as is, so it can never break the page.
// - Anything unusable (empty, http:, data:, javascript:) becomes the placeholder.

export const PLACEHOLDER_IMAGE_URL = "/placeholders/painting-navy.webp";

const CLOUDINARY_HOST = "res.cloudinary.com";

export type ImageSource = "cloudinary" | "local" | "external";

export function safeImageUrl(url: string | null | undefined): string {
  const value = url?.trim();
  if (!value) return PLACEHOLDER_IMAGE_URL;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.toString() : PLACEHOLDER_IMAGE_URL;
  } catch {
    return PLACEHOLDER_IMAGE_URL;
  }
}

export function imageSource(url: string): ImageSource {
  if (url.startsWith("/")) return "local";
  try {
    return new URL(url).hostname === CLOUDINARY_HOST ? "cloudinary" : "external";
  } catch {
    return "local";
  }
}

/** Cloudinary delivery URL for one width: AVIF/WebP, automatic quality, never upscaled. */
export function cloudinaryLoaderUrl(url: string, width: number): string {
  if (imageSource(url) !== "cloudinary" || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${Math.round(width)}/`);
}

/** Large rendition for the zoom view (never the multi-megabyte original). */
export function zoomImageUrl(url: string, width = 1800): string {
  const safe = safeImageUrl(url);
  return imageSource(safe) === "cloudinary" ? cloudinaryLoaderUrl(safe, width) : safe;
}
