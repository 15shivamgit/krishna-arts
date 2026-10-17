import type { Metadata } from "next";
import { getEnv } from "@/lib/env";
import { getSettings, localized } from "@/lib/settings";
import { getSiteInfo } from "@/lib/site-info";

// Search and sharing metadata for storefront pages (07-pages.md; docs/tasks/phase-10.md): one
// canonical address per language, hreflang links to the other language, and Open Graph / Twitter
// cards so a link shared on WhatsApp shows a title, a line of text and a picture. Default text and
// image come from Admin > Settings > SEO.

export type SeoImage = { url: string; alt?: string; width?: number; height?: number };

export function siteUrl(): string {
  return getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
}

/** "/shop" -> "/hi/shop" for Hindi; "/" -> "/hi". */
export function localePath(locale: string, path: string): string {
  const clean = path === "/" ? "" : path;
  if (locale === "hi") return `/hi${clean}`;
  return clean || "/";
}

export function absoluteUrl(pathOrUrl: string): string {
  return /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${siteUrl()}${pathOrUrl}`;
}

/**
 * A 1200 × 630 JPEG for link previews. Cloudinary photos are cropped around the subject by URL;
 * site images are used as they are.
 */
export function sharingImage(url: string, alt?: string): SeoImage {
  if (/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)) {
    return {
      url: url.replace("/image/upload/", "/image/upload/c_fill,g_auto,w_1200,h_630,q_auto,f_jpg/"),
      width: 1200,
      height: 630,
      ...(alt ? { alt } : {}),
    };
  }
  return { url: absoluteUrl(url), ...(alt ? { alt } : {}) };
}

export async function pageMetadata(input: {
  locale: string;
  /** Path without the language prefix, e.g. "/shop/radha-krishna". */
  path: string;
  /** Page title; the layout adds " | <shop name>". Omit for the home page (site title). */
  title?: string;
  description?: string | null;
  image?: SeoImage | null;
  type?: "website" | "article";
}): Promise<Metadata> {
  const { locale, path } = input;
  const [settings, site] = await Promise.all([getSettings(), getSiteInfo(locale)]);
  const siteTitle = localized(settings["seo.defaultTitle"], locale) || site.name;
  const description =
    input.description?.trim().slice(0, 300) ||
    localized(settings["seo.defaultDescription"], locale);
  const fallbackImage = settings["seo.ogImageUrl"] ?? site.logoFullUrl;
  const image = input.image ?? (fallbackImage ? sharingImage(fallbackImage, site.name) : null);
  const canonical = localePath(locale, path);
  const shareTitle = input.title ? `${input.title} | ${site.name}` : siteTitle;

  return {
    ...(input.title ? { title: input.title } : {}),
    description,
    alternates: {
      canonical,
      languages: {
        "en-IN": localePath("en", path),
        "hi-IN": localePath("hi", path),
        "x-default": localePath("en", path),
      },
    },
    openGraph: {
      type: input.type ?? "website",
      siteName: site.name,
      locale: locale === "hi" ? "hi_IN" : "en_IN",
      alternateLocale: locale === "hi" ? ["en_IN"] : ["hi_IN"],
      url: canonical,
      title: shareTitle,
      description,
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: shareTitle,
      description,
      ...(image ? { images: [image.url] } : {}),
    },
  };
}

/** Structured data for a <script type="application/ld+json">; "<" is escaped so text cannot end the tag. */
export function jsonLdHtml(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
