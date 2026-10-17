import { unstable_cache } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { withBuildFallback } from "@/lib/build-phase";
import { CACHE_TAGS } from "@/lib/cache";
import { runTransaction, type TransactionClient } from "@/lib/db-transaction";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import { slugify, withSuffix } from "@/lib/slug";
import {
  BLOG_PAGE_SIZE,
  type AdminBlogQuery,
  type BlogFilter,
  type BlogInput,
  type BlogType,
} from "@/lib/validations/blog";
import { youtubeId, youtubeThumbnail } from "@/lib/youtube";
import { cleanupImages, removedUrls } from "@/services/images";

// Blog (07-pages.md, Blog; 06-admin-module.md, Blog): the artists' stories, photo galleries from
// melas and exhibitions, videos and newspaper features. Admin writes here; the storefront reads
// through cached getters tagged `blog` and `blog:{slug}`, so a save shows on the next page load.

const REVALIDATE = 300;
const NOT_FOUND = "This blog post does not exist or was deleted.";
const SLUG_TAKEN = "This web address (slug) is already used by another post. Change it a little.";
const CHANGED_ELSEWHERE =
  "Someone else changed this post while you were editing. Reload the page to see their changes.";

export type Locale = "en" | "hi";

function pick(locale: Locale, en: string | null, hi: string | null | undefined): string {
  const text = locale === "hi" && hi?.trim() ? hi : (en ?? "");
  return text.replace(/^\[Sample\]\s*/, "");
}

function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Cover: the first photo, else the YouTube thumbnail, else none. */
function coverOf(images: { url: string }[], videoUrl: string | null): string | null {
  if (images[0]) return images[0].url;
  const id = youtubeId(videoUrl);
  return id ? youtubeThumbnail(id) : null;
}

// ---------- Admin ----------

export interface AdminBlogRow {
  id: string;
  slug: string;
  type: BlogType;
  titleEn: string;
  coverUrl: string | null;
  publishedAt: string;
  isPublished: boolean;
  isFeatured: boolean;
  updatedAt: string;
}

export interface AdminBlogPost {
  id: string;
  slug: string;
  type: BlogType;
  titleEn: string;
  titleHi: string | null;
  excerptEn: string | null;
  excerptHi: string | null;
  bodyEn: string | null;
  bodyHi: string | null;
  videoUrl: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  publishedAt: string;
  isPublished: boolean;
  isFeatured: boolean;
  images: { url: string; publicId: string | null; alt: string | null }[];
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: string;
}

const adminListSelect = {
  id: true,
  slug: true,
  type: true,
  titleEn: true,
  videoUrl: true,
  publishedAt: true,
  isPublished: true,
  isFeatured: true,
  updatedAt: true,
  images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
} satisfies Prisma.BlogPostSelect;

export async function listAdminBlogPosts(query: AdminBlogQuery): Promise<Page<AdminBlogRow>> {
  const where: Prisma.BlogPostWhereInput = {};
  if (query.search) {
    where.OR = [
      { titleEn: { contains: query.search } },
      { titleHi: { contains: query.search } },
      { slug: { contains: query.search.toLowerCase() } },
    ];
  }
  if (query.type) where.type = query.type;
  if (query.published !== undefined) where.isPublished = query.published;
  const rows = await getPrisma().blogPost.findMany({
    where,
    select: adminListSelect,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  return {
    items: page.items.map((row) => ({
      id: row.id,
      slug: row.slug,
      type: row.type,
      titleEn: row.titleEn,
      coverUrl: coverOf(row.images, row.videoUrl),
      publishedAt: dateOnly(row.publishedAt),
      isPublished: row.isPublished,
      isFeatured: row.isFeatured,
      updatedAt: row.updatedAt.toISOString(),
    })),
    meta: page.meta,
  };
}

export async function getAdminBlogPost(id: string): Promise<AdminBlogPost> {
  const row = await getPrisma().blogPost.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!row) throw new AppError("NOT_FOUND", NOT_FOUND);
  return {
    id: row.id,
    slug: row.slug,
    type: row.type,
    titleEn: row.titleEn,
    titleHi: row.titleHi,
    excerptEn: row.excerptEn,
    excerptHi: row.excerptHi,
    bodyEn: row.bodyEn,
    bodyHi: row.bodyHi,
    videoUrl: row.videoUrl,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    publishedAt: dateOnly(row.publishedAt),
    isPublished: row.isPublished,
    isFeatured: row.isFeatured,
    images: row.images.map((image) => ({
      url: image.url,
      publicId: image.publicId,
      alt: image.alt,
    })),
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function resolveSlug(
  tx: TransactionClient,
  input: BlogInput,
  excludeId?: string,
): Promise<string> {
  const taken = async (slug: string) =>
    (await tx.blogPost.count({
      where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    })) > 0;
  if (input.slug) {
    if (await taken(input.slug)) {
      throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
    }
    return input.slug;
  }
  const base = slugify(input.titleEn) || "post";
  for (let attempt = 1; attempt < 50; attempt += 1) {
    const candidate = withSuffix(base, attempt);
    if (!(await taken(candidate))) return candidate;
  }
  throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
}

function postData(input: BlogInput) {
  return {
    type: input.type,
    titleEn: input.titleEn,
    titleHi: input.titleHi,
    excerptEn: input.excerptEn,
    excerptHi: input.excerptHi,
    bodyEn: input.bodyEn,
    bodyHi: input.bodyHi,
    videoUrl: input.videoUrl,
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    publishedAt: input.publishedAt,
    isPublished: input.isPublished,
    isFeatured: input.isFeatured,
    metaTitle: input.metaTitle,
    metaDescription: input.metaDescription,
  };
}

function imageRows(input: BlogInput) {
  return input.images.map((image, index) => ({
    url: image.url,
    publicId: image.publicId,
    alt: image.alt,
    sortOrder: index,
  }));
}

function rethrowSlug(error: unknown): never {
  if (isUniqueViolation(error, "slug")) {
    throw new AppError("CONFLICT", SLUG_TAKEN, { fields: { slug: SLUG_TAKEN } });
  }
  throw error;
}

export async function createBlogPost(input: BlogInput): Promise<{ id: string; slug: string }> {
  return runTransaction(async (tx) => {
    const slug = await resolveSlug(tx, input);
    return tx.blogPost.create({
      data: { ...postData(input), slug, images: { create: imageRows(input) } },
      select: { id: true, slug: true },
    });
  }).catch(rethrowSlug);
}

export async function updateBlogPost(
  id: string,
  input: BlogInput,
): Promise<{ id: string; slug: string; previousSlug: string }> {
  let removed: string[] = [];
  const result = await runTransaction(async (tx) => {
    const current = await tx.blogPost.findUnique({
      where: { id },
      select: { slug: true, updatedAt: true, images: { select: { url: true } } },
    });
    if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
    if (
      input.expectedUpdatedAt &&
      new Date(input.expectedUpdatedAt).getTime() !== current.updatedAt.getTime()
    ) {
      throw new AppError("CONFLICT", CHANGED_ELSEWHERE);
    }
    const slug = await resolveSlug(tx, { ...input, slug: input.slug || current.slug }, id);
    await tx.blogImage.deleteMany({ where: { postId: id } });
    const post = await tx.blogPost.update({
      where: { id },
      data: { ...postData(input), slug, images: { create: imageRows(input) } },
      select: { id: true, slug: true },
    });
    removed = removedUrls(
      current.images.map((image) => image.url),
      input.images.map((image) => image.url),
    );
    return { ...post, previousSlug: current.slug };
  }).catch(rethrowSlug);
  await cleanupImages(removed);
  return result;
}

export async function toggleBlogPost(
  id: string,
  patch: { isPublished?: boolean | undefined; isFeatured?: boolean | undefined },
): Promise<{ slug: string; isPublished: boolean; isFeatured: boolean }> {
  const post = await getPrisma().blogPost.findUnique({
    where: { id },
    select: { videoUrl: true, _count: { select: { images: true } } },
  });
  if (!post) throw new AppError("NOT_FOUND", NOT_FOUND);
  if (patch.isPublished && post._count.images === 0 && !post.videoUrl) {
    throw new AppError(
      "CONFLICT",
      "Add at least one photo (or a YouTube link) before publishing this post.",
    );
  }
  return getPrisma().blogPost.update({
    where: { id },
    data: {
      ...(patch.isPublished !== undefined ? { isPublished: patch.isPublished } : {}),
      ...(patch.isFeatured !== undefined ? { isFeatured: patch.isFeatured } : {}),
    },
    select: { slug: true, isPublished: true, isFeatured: true },
  });
}

/** Blog posts are not linked to orders, so deleting is permanent (its photos are cleaned up). */
export async function deleteBlogPost(id: string): Promise<{ slug: string }> {
  const post = await getPrisma().blogPost.findUnique({
    where: { id },
    select: { slug: true, images: { select: { url: true } } },
  });
  if (!post) throw new AppError("NOT_FOUND", NOT_FOUND);
  await getPrisma().blogPost.delete({ where: { id } });
  await cleanupImages(post.images.map((image) => image.url));
  return { slug: post.slug };
}

// ---------- Storefront ----------

const PUBLIC_POST: Prisma.BlogPostWhereInput = { isPublished: true };

export interface BlogCard {
  slug: string;
  type: BlogType;
  title: string;
  excerpt: string | null;
  cover: string | null;
  hasVideo: boolean;
  photoCount: number;
  sourceName: string | null;
  publishedAt: string;
  isFeatured: boolean;
}

const cardSelect = {
  slug: true,
  type: true,
  titleEn: true,
  titleHi: true,
  excerptEn: true,
  excerptHi: true,
  bodyEn: true,
  bodyHi: true,
  videoUrl: true,
  sourceName: true,
  publishedAt: true,
  isFeatured: true,
  images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
} satisfies Prisma.BlogPostSelect;

/** The excerpt, or the first lines of the body. */
function excerptOf(excerpt: string | null, body: string | null): string | null {
  if (excerpt?.trim()) return excerpt.trim();
  const text = body?.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > 180 ? `${text.slice(0, 177).replace(/\s+\S*$/, "")}…` : text;
}

function toCard(row: Prisma.BlogPostGetPayload<{ select: typeof cardSelect }>, locale: Locale) {
  const hindi = locale === "hi";
  return {
    slug: row.slug,
    type: row.type,
    title: pick(locale, row.titleEn, row.titleHi),
    excerpt:
      excerptOf(
        hindi && row.excerptHi?.trim() ? row.excerptHi : row.excerptEn,
        hindi && row.bodyHi?.trim() ? row.bodyHi : row.bodyEn,
      )?.replace(/^\[Sample\]\s*/, "") ?? null,
    cover: coverOf(row.images, row.videoUrl),
    hasVideo: Boolean(youtubeId(row.videoUrl)),
    photoCount: row.images.length,
    sourceName: row.sourceName,
    publishedAt: dateOnly(row.publishedAt),
    isFeatured: row.isFeatured,
  } satisfies BlogCard;
}

export interface BlogListPage {
  featured: BlogCard | null;
  items: BlogCard[];
  page: number;
  pages: number;
  total: number;
  counts: Record<BlogFilter | "all", number>;
}

export async function readBlogPage(
  filter: BlogFilter | null,
  page: number,
  locale: Locale,
): Promise<BlogListPage> {
  const prisma = getPrisma();
  const where: Prisma.BlogPostWhereInput = {
    ...PUBLIC_POST,
    ...(filter ? { type: filter.toUpperCase() as BlogType } : {}),
  };
  // On the first page of "All", the newest featured post gets the large card on top.
  const featuredRow =
    !filter && page === 1
      ? await prisma.blogPost.findFirst({
          where: { ...PUBLIC_POST, isFeatured: true },
          select: cardSelect,
          orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        })
      : null;
  const listWhere: Prisma.BlogPostWhereInput = featuredRow
    ? { ...where, NOT: { slug: featuredRow.slug } }
    : where;
  const [total, rows, grouped] = await Promise.all([
    prisma.blogPost.count({ where: listWhere }),
    prisma.blogPost.findMany({
      where: listWhere,
      select: cardSelect,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * BLOG_PAGE_SIZE,
      take: BLOG_PAGE_SIZE,
    }),
    prisma.blogPost.groupBy({ by: ["type"], where: PUBLIC_POST, _count: { _all: true } }),
  ]);
  const counts = { all: 0, story: 0, photos: 0, video: 0, newspaper: 0 };
  for (const group of grouped) {
    counts[group.type.toLowerCase() as BlogFilter] = group._count._all;
    counts.all += group._count._all;
  }
  return {
    featured: featuredRow ? toCard(featuredRow, locale) : null,
    items: rows.map((row) => toCard(row, locale)),
    page,
    pages: Math.max(1, Math.ceil(total / BLOG_PAGE_SIZE)),
    total,
    counts,
  };
}

export const getBlogPage = unstable_cache(
  (filter: BlogFilter | null, page: number, locale: Locale) =>
    withBuildFallback(() => readBlogPage(filter, page, locale), {
      featured: null,
      items: [],
      page,
      pages: 1,
      total: 0,
      counts: { all: 0, story: 0, photos: 0, video: 0, newspaper: 0 },
    }),
  ["blog-page"],
  { tags: [CACHE_TAGS.blog], revalidate: REVALIDATE },
);

export interface BlogPostView extends BlogCard {
  paragraphs: string[];
  /** True when Hindi was asked for but the post has no Hindi text (English is shown). */
  englishOnly: boolean;
  images: { url: string; alt: string }[];
  videoId: string | null;
  sourceUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: string;
}

export async function readBlogPost(slug: string, locale: Locale): Promise<BlogPostView | null> {
  const row = await getPrisma().blogPost.findFirst({
    where: { ...PUBLIC_POST, slug },
    select: {
      ...cardSelect,
      sourceUrl: true,
      metaTitle: true,
      metaDescription: true,
      updatedAt: true,
      images: { select: { url: true, alt: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!row) return null;
  const hindiBody = locale === "hi" && Boolean(row.bodyHi?.trim());
  const body = (hindiBody ? row.bodyHi : row.bodyEn) ?? "";
  const title = pick(locale, row.titleEn, row.titleHi);
  return {
    ...toCard(row, locale),
    paragraphs: body
      .replace(/^\[Sample\]\s*/, "")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean),
    englishOnly: locale === "hi" && !hindiBody && Boolean(row.bodyEn?.trim()),
    images: row.images.map((image, index) => ({
      url: image.url,
      alt: image.alt?.trim() || `${title} (${index + 1})`,
    })),
    videoId: youtubeId(row.videoUrl),
    sourceUrl: row.sourceUrl,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function getBlogPost(slug: string, locale: Locale): Promise<BlogPostView | null> {
  return unstable_cache(
    () => withBuildFallback(() => readBlogPost(slug, locale), null),
    ["blog-post", slug, locale],
    { tags: [CACHE_TAGS.blogPost(slug), CACHE_TAGS.blog], revalidate: REVALIDATE },
  )();
}

/** Newest other posts, preferring the same type, for "More from the blog". */
export const getRelatedBlogPosts = unstable_cache(
  (slug: string, type: BlogType, locale: Locale, limit = 3) =>
    withBuildFallback(async () => {
      const prisma = getPrisma();
      const same = await prisma.blogPost.findMany({
        where: { ...PUBLIC_POST, type, NOT: { slug } },
        select: cardSelect,
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        take: limit,
      });
      const others =
        same.length < limit
          ? await prisma.blogPost.findMany({
              where: { ...PUBLIC_POST, NOT: [{ slug }, { type }] },
              select: cardSelect,
              orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
              take: limit - same.length,
            })
          : [];
      return [...same, ...others].map((row) => toCard(row, locale));
    }, []),
  ["blog-related"],
  { tags: [CACHE_TAGS.blog], revalidate: REVALIDATE },
);

export async function publicBlogSlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  return withBuildFallback(
    () =>
      getPrisma().blogPost.findMany({
        where: PUBLIC_POST,
        select: { slug: true, updatedAt: true },
        orderBy: { publishedAt: "desc" },
      }),
    [],
  );
}
