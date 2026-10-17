import type { MetadataRoute } from "next";
import { localePath, siteUrl } from "@/lib/seo";
import { publicBlogSlugs } from "@/services/blog";
import { sitemapPaintings } from "@/services/catalog";

// /sitemap.xml (docs/tasks/phase-10.md): every public page in English and Hindi, each with its
// other-language link. Rebuilt at most once an hour.
export const revalidate = 3600;

const PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] =
  [
    { path: "/", priority: 1, changeFrequency: "daily" },
    { path: "/shop", priority: 0.9, changeFrequency: "daily" },
    { path: "/custom-order", priority: 0.7, changeFrequency: "monthly" },
    { path: "/about", priority: 0.6, changeFrequency: "monthly" },
    { path: "/blog", priority: 0.6, changeFrequency: "weekly" },
    { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.4, changeFrequency: "monthly" },
    { path: "/shipping-policy", priority: 0.2, changeFrequency: "monthly" },
    { path: "/returns-policy", priority: 0.2, changeFrequency: "monthly" },
    { path: "/privacy-policy", priority: 0.2, changeFrequency: "monthly" },
    { path: "/terms", priority: 0.2, changeFrequency: "monthly" },
  ];

function entries(
  path: string,
  extra: Omit<MetadataRoute.Sitemap[number], "url" | "alternates">,
): MetadataRoute.Sitemap {
  const base = siteUrl();
  const languages = {
    "en-IN": `${base}${localePath("en", path)}`,
    "hi-IN": `${base}${localePath("hi", path)}`,
  };
  return ["en", "hi"].map((locale) => ({
    url: `${base}${localePath(locale, path)}`,
    alternates: { languages },
    ...extra,
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [paintings, posts] = await Promise.all([sitemapPaintings(), publicBlogSlugs()]);
  return [
    ...PAGES.flatMap((page) =>
      entries(page.path, { priority: page.priority, changeFrequency: page.changeFrequency }),
    ),
    ...paintings.flatMap((painting) =>
      entries(`/shop/${painting.slug}`, {
        lastModified: painting.updatedAt,
        priority: 0.8,
        changeFrequency: "weekly",
      }),
    ),
    ...posts.flatMap((post) =>
      entries(`/blog/${post.slug}`, {
        lastModified: post.updatedAt,
        priority: 0.5,
        changeFrequency: "monthly",
      }),
    ),
  ];
}
