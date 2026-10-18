import { unstable_cache } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { withBuildFallback } from "@/lib/build-phase";
import { CACHE_TAGS } from "@/lib/cache";
import type { PageMeta } from "@/lib/api-response";
import { getPrisma } from "@/lib/prisma";
import { effectivePrice, isOfferActive } from "@/lib/pricing";
import { HOME_REVIEWS_LIMIT, mergeHomeReviews } from "@/lib/home-reviews";
import { normalizeTag } from "@/lib/tags";
import { treeOrder } from "@/services/categories";
import { readLatestReviews } from "@/services/reviews";
import { formatSize } from "@/lib/size";
import type { ShopQuery } from "@/lib/validations/catalog";

// Storefront reads (07-pages.md). One rule decides what a visitor may see: a painting is public
// when it is published, not deleted, and its category is active and not deleted. Every read is
// cached with the tags the admin revalidates, plus a 5 minute safety revalidate (02-architecture.md).

const REVALIDATE = 300;

const PUBLIC_CATEGORY = { isActive: true, deletedAt: null } satisfies Prisma.CategoryWhereInput;

export const PUBLIC_PAINTING: Prisma.PaintingWhereInput = {
  isPublished: true,
  deletedAt: null,
  category: { isActive: true, deletedAt: null },
};

export type Locale = "en" | "hi";

/** The language's text (English when Hindi is empty), without the seed's "[Sample]" marker. */
function pick(locale: Locale, en: string, hi: string | null | undefined): string {
  const text = locale === "hi" && hi?.trim() ? hi : en;
  return text.replace(/^\[Sample\]\s*/, "");
}

export interface PaintingCard {
  id: string;
  slug: string;
  title: string;
  /** What it costs now: the offer price while an offer runs (lib/pricing.ts). */
  price: number;
  /** The regular price, only while an offer runs (shown struck through). */
  listPrice: number | null;
  /** When a running offer ends (ISO), if it has an end. */
  offerEndsAt: string | null;
  image: string | null;
  imageAlt: string;
  sold: boolean;
  size: string;
  category: string;
}

export const cardSelect = {
  id: true,
  slug: true,
  titleEn: true,
  titleHi: true,
  price: true,
  offerPrice: true,
  offerStartsAt: true,
  offerEndsAt: true,
  stock: true,
  widthCm: true,
  heightCm: true,
  category: { select: { nameEn: true, nameHi: true } },
  images: { select: { url: true, alt: true }, orderBy: { sortOrder: "asc" }, take: 1 },
} satisfies Prisma.PaintingSelect;

type CardRow = Prisma.PaintingGetPayload<{ select: typeof cardSelect }>;

/**
 * Cards are cached for up to 5 minutes, so an offer starts or ends on the site within that time;
 * checkout always prices from the database at that moment.
 */
export function toCard(row: CardRow, locale: Locale, now: Date = new Date()): PaintingCard {
  const title = pick(locale, row.titleEn, row.titleHi);
  const onOffer = isOfferActive(row, now);
  return {
    id: row.id,
    slug: row.slug,
    title,
    price: effectivePrice(row, now),
    listPrice: onOffer ? row.price : null,
    offerEndsAt: onOffer && row.offerEndsAt ? row.offerEndsAt.toISOString() : null,
    image: row.images[0]?.url ?? null,
    imageAlt: row.images[0]?.alt || title,
    sold: row.stock <= 0,
    size: formatSize(Number(row.widthCm), Number(row.heightCm)),
    category: pick(locale, row.category.nameEn, row.category.nameHi),
  };
}

/** Size buckets by the longer side (09-design.md): small <= 40 cm, medium <= 75 cm, large above. */
function sizeWhere(size: "small" | "medium" | "large"): Prisma.PaintingWhereInput {
  if (size === "small") return { widthCm: { lte: 40 }, heightCm: { lte: 40 } };
  if (size === "medium") {
    return {
      AND: [
        { widthCm: { lte: 75 }, heightCm: { lte: 75 } },
        { OR: [{ widthCm: { gt: 40 } }, { heightCm: { gt: 40 } }] },
      ],
    };
  }
  return { OR: [{ widthCm: { gt: 75 } }, { heightCm: { gt: 75 } }] };
}

export function shopWhere(
  query: Omit<ShopQuery, "cursor" | "limit" | "sort">,
): Prisma.PaintingWhereInput {
  const and: Prisma.PaintingWhereInput[] = [PUBLIC_PAINTING];
  if (!query.sold) and.push({ stock: { gt: 0 } });
  // A main category also shows its sub-categories' paintings (owner request 2026-10-18).
  if (query.category) {
    and.push({
      category: { OR: [{ slug: query.category }, { parent: { slug: query.category } }] },
    });
  }
  if (query.tag) and.push({ tags: { some: { tag: { slug: query.tag } } } });
  if (query.size) and.push(sizeWhere(query.size));
  if (query.minPrice !== undefined) and.push({ price: { gte: query.minPrice * 100 } });
  if (query.maxPrice !== undefined) and.push({ price: { lte: query.maxPrice * 100 } });
  if (query.search) {
    const term = query.search;
    and.push({
      OR: [
        { titleEn: { contains: term } },
        { titleHi: { contains: term } },
        { descriptionEn: { contains: term } },
        { descriptionHi: { contains: term } },
        // Hashtags (owner request 2026-10-18): "diwali" or "#diwali" finds #diwali paintings.
        { tags: { some: { tag: { slug: { contains: normalizeTag(term) || term } } } } },
      ],
    });
  }
  return { AND: and };
}

function shopOrder(sort: ShopQuery["sort"]): Prisma.PaintingOrderByWithRelationInput[] {
  if (sort === "price-asc") return [{ price: "asc" }, { id: "asc" }];
  if (sort === "price-desc") return [{ price: "desc" }, { id: "desc" }];
  return [{ createdAt: "desc" }, { id: "desc" }];
}

export interface ShopPage {
  items: PaintingCard[];
  meta: PageMeta;
}

export async function readShopPage(query: ShopQuery, locale: Locale): Promise<ShopPage> {
  const where = shopWhere(query);
  const prisma = getPrisma();
  const [rows, total] = await Promise.all([
    prisma.painting.findMany({
      where,
      select: cardSelect,
      orderBy: shopOrder(query.sort),
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    }),
    query.cursor ? Promise.resolve(undefined) : prisma.painting.count({ where }),
  ]);
  const hasMore = rows.length > query.limit;
  const items = (hasMore ? rows.slice(0, query.limit) : rows).map((row) => toCard(row, locale));
  return {
    items,
    meta: {
      hasMore,
      nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
      ...(total !== undefined ? { total } : {}),
    },
  };
}

export const getShopPage = unstable_cache(
  (query: ShopQuery, locale: Locale) =>
    withBuildFallback(() => readShopPage(query, locale), {
      items: [],
      meta: { hasMore: false, nextCursor: null, total: 0 },
    }),
  ["shop-page"],
  { tags: [CACHE_TAGS.paintings, CACHE_TAGS.categories], revalidate: REVALIDATE },
);

export const getFeaturedPaintings = unstable_cache(
  (locale: Locale, limit = 8) =>
    withBuildFallback(async () => {
      const rows = await getPrisma().painting.findMany({
        where: { ...PUBLIC_PAINTING, isFeatured: true },
        select: cardSelect,
        // Available ones first, then newest.
        orderBy: [{ stock: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        take: limit,
      });
      return rows.map((row) => toCard(row, locale));
    }, []),
  ["featured-paintings"],
  { tags: [CACHE_TAGS.paintings, CACHE_TAGS.categories], revalidate: REVALIDATE },
);

export interface CategoryTile {
  slug: string;
  name: string;
  image: string | null;
  /** Public paintings; a main category counts its sub-categories' paintings too. */
  count: number;
  /** The main category's slug for a sub-category, else null. */
  parentSlug: string | null;
}

/**
 * Active themes: main categories in admin order, each followed by its sub-categories, with
 * painting counts and tile pictures. A main category adds up its sub-categories and borrows the
 * first sub-category's picture when it has none of its own.
 */
export async function readCategoryTiles(locale: Locale): Promise<CategoryTile[]> {
  const rows = await getPrisma().category.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: {
      parent: { select: { slug: true } },
      _count: { select: { paintings: { where: { isPublished: true, deletedAt: null } } } },
      // Tile picture when the admin has not set one: the theme's best painting (featured
      // first, then the most expensive).
      paintings: {
        where: { isPublished: true, deletedAt: null },
        orderBy: [{ isFeatured: "desc" }, { price: "desc" }],
        take: 1,
        select: { images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 } },
      },
    },
  });
  const own = treeOrder(rows).map((row) => ({
    id: row.id,
    parentId: row.parentId,
    slug: row.slug,
    name: pick(locale, row.nameEn, row.nameHi),
    image: row.imageUrl ?? row.paintings[0]?.images[0]?.url ?? null,
    count: row._count.paintings,
    parentSlug: row.parent?.slug ?? null,
  }));
  return own.map((tile): CategoryTile => {
    const children = own.filter((child) => child.parentId === tile.id);
    return {
      slug: tile.slug,
      name: tile.name,
      parentSlug: tile.parentSlug,
      count: tile.count + children.reduce((sum, child) => sum + child.count, 0),
      image: tile.image ?? children.find((child) => child.image)?.image ?? null,
    };
  });
}

export const getCategories = unstable_cache(
  (locale: Locale) => withBuildFallback(() => readCategoryTiles(locale), [] as CategoryTile[]),
  ["categories"],
  { tags: [CACHE_TAGS.categories, CACHE_TAGS.paintings], revalidate: REVALIDATE },
);

export interface PaintingDetail extends PaintingCard {
  description: string | null;
  images: { url: string; alt: string }[];
  categorySlug: string;
  /** The main category when the painting is in a sub-category (breadcrumb). */
  categoryParent: { slug: string; name: string } | null;
  /** Hashtags without "#", in the admin's order. */
  tags: string[];
  widthCm: number;
  heightCm: number;
  sizeNote: string | null;
  material: string;
  isFramed: boolean;
  weightGrams: number | null;
  dispatchDays: number;
  metaTitle: string | null;
  metaDescription: string | null;
}

export async function readPainting(slug: string, locale: Locale): Promise<PaintingDetail | null> {
  const row = await getPrisma().painting.findFirst({
    where: { ...PUBLIC_PAINTING, slug },
    include: {
      category: {
        select: {
          slug: true,
          nameEn: true,
          nameHi: true,
          parent: { select: { slug: true, nameEn: true, nameHi: true } },
        },
      },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
      tags: { orderBy: { sortOrder: "asc" }, select: { tag: { select: { slug: true } } } },
    },
  });
  if (!row) return null;
  const card = toCard({ ...row, images: row.images.slice(0, 1) }, locale);
  return {
    ...card,
    description:
      locale === "hi" && row.descriptionHi?.trim() ? row.descriptionHi : row.descriptionEn,
    images: row.images.map((image, index) => ({
      url: image.url,
      alt: image.alt || `${card.title} ${index + 1}`,
    })),
    categorySlug: row.category.slug,
    tags: row.tags.map((item) => item.tag.slug),
    categoryParent: row.category.parent
      ? {
          slug: row.category.parent.slug,
          name: pick(locale, row.category.parent.nameEn, row.category.parent.nameHi),
        }
      : null,
    widthCm: Number(row.widthCm),
    heightCm: Number(row.heightCm),
    sizeNote: row.sizeNote,
    material: row.material,
    isFramed: row.isFramed,
    weightGrams: row.weightGrams,
    dispatchDays: row.dispatchDays,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
  };
}

/** Cached per slug; the admin revalidates `painting:{slug}` (and `paintings`) on every save. */
export function getPainting(slug: string, locale: Locale): Promise<PaintingDetail | null> {
  return unstable_cache(
    () => withBuildFallback(() => readPainting(slug, locale), null),
    ["painting", slug, locale],
    {
      tags: [CACHE_TAGS.painting(slug), CACHE_TAGS.paintings],
      revalidate: REVALIDATE,
    },
  )();
}

export const SIMILAR_LIMIT = 8;

/**
 * "You may also like" under a painting (07-pages.md, Painting detail), up to 8:
 *  1. available paintings from the same category, newest first;
 *  2. available paintings from other categories at a similar price (half to double), closest first;
 *  3. any other available painting, newest first;
 *  4. sold paintings from the same category (they lead to "order a similar custom painting").
 */
export async function readSimilarPaintings(
  slug: string,
  categorySlug: string,
  price: number,
  locale: Locale,
  limit = SIMILAR_LIMIT,
): Promise<PaintingCard[]> {
  const prisma = getPrisma();
  const picked: CardRow[] = [];
  const taken = () => [slug, ...picked.map((row) => row.slug)];
  const room = () => limit - picked.length;
  const available = { ...PUBLIC_PAINTING, stock: { gt: 0 } };
  const newest = [{ createdAt: "desc" as const }, { id: "desc" as const }];

  picked.push(
    ...(await prisma.painting.findMany({
      where: {
        ...available,
        category: { ...PUBLIC_CATEGORY, slug: categorySlug },
        slug: { notIn: taken() },
      },
      select: cardSelect,
      orderBy: newest,
      take: room(),
    })),
  );
  if (room() > 0) {
    const candidates = await prisma.painting.findMany({
      where: {
        ...available,
        slug: { notIn: taken() },
        price: { gte: Math.floor(price / 2), lte: price * 2 },
      },
      select: cardSelect,
      take: 40,
    });
    candidates.sort((a, b) => Math.abs(a.price - price) - Math.abs(b.price - price));
    picked.push(...candidates.slice(0, room()));
  }
  if (room() > 0) {
    picked.push(
      ...(await prisma.painting.findMany({
        where: { ...available, slug: { notIn: taken() } },
        select: cardSelect,
        orderBy: newest,
        take: room(),
      })),
    );
  }
  if (room() > 0) {
    picked.push(
      ...(await prisma.painting.findMany({
        where: {
          ...PUBLIC_PAINTING,
          stock: 0,
          category: { ...PUBLIC_CATEGORY, slug: categorySlug },
          slug: { notIn: taken() },
        },
        select: cardSelect,
        orderBy: newest,
        take: room(),
      })),
    );
  }
  return picked.map((row) => toCard(row, locale));
}

export const getSimilarPaintings = unstable_cache(
  (slug: string, categorySlug: string, price: number, locale: Locale) =>
    withBuildFallback(
      () => readSimilarPaintings(slug, categorySlug, price, locale),
      [] as PaintingCard[],
    ),
  ["similar-paintings"],
  { tags: [CACHE_TAGS.paintings, CACHE_TAGS.categories], revalidate: REVALIDATE },
);

/** Slugs to prerender at build time (painting pages are static + revalidated by tag). */
export async function publicPaintingSlugs(): Promise<string[]> {
  return withBuildFallback(async () => {
    const rows = await getPrisma().painting.findMany({
      where: PUBLIC_PAINTING,
      select: { slug: true },
    });
    return rows.map((row) => row.slug);
  }, []);
}

/** Public paintings for the sitemap, with the date they last changed. */
export async function sitemapPaintings(): Promise<{ slug: string; updatedAt: Date }[]> {
  return withBuildFallback(
    () =>
      getPrisma().painting.findMany({
        where: PUBLIC_PAINTING,
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
      }),
    [],
  );
}

export interface HeroBanner {
  id: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
}

export const getBanners = unstable_cache(
  (locale: Locale) =>
    withBuildFallback(async () => {
      const now = new Date();
      const rows = await getPrisma().banner.findMany({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
          ],
        },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        take: 3,
      });
      return rows.map((row) => ({
        id: row.id,
        imageUrl: row.imageUrl,
        mobileImageUrl: row.mobileImageUrl,
        title: row.titleEn ? pick(locale, row.titleEn, row.titleHi) : "",
        subtitle: row.subtitleEn ? pick(locale, row.subtitleEn, row.subtitleHi) : null,
        ctaLabel: row.ctaLabelEn ? pick(locale, row.ctaLabelEn, row.ctaLabelHi) : null,
        ctaHref: row.ctaHref,
      }));
    }, [] as HeroBanner[]),
  ["banners"],
  // Banner start/end times pass without an admin save, so this cache also expires every 5 minutes.
  { tags: [CACHE_TAGS.banners], revalidate: REVALIDATE },
);

export interface MediaEntry {
  id: string;
  type: "NEWS" | "MELA" | "VISIT";
  title: string;
  url: string | null;
  imageUrl: string | null;
  date: string | null;
}

export const getMedia = unstable_cache(
  (locale: Locale) =>
    withBuildFallback(async () => {
      const rows = await getPrisma().mediaItem.findMany({
        where: { isPublished: true },
        orderBy: [{ sortOrder: "asc" }, { date: "desc" }, { id: "asc" }],
      });
      return rows.map((row) => ({
        id: row.id,
        type: row.type,
        title: pick(locale, row.titleEn, row.titleHi),
        url: row.url,
        imageUrl: row.imageUrl,
        date: row.date ? row.date.toISOString().slice(0, 10) : null,
      }));
    }, [] as MediaEntry[]),
  ["media"],
  { tags: [CACHE_TAGS.media], revalidate: REVALIDATE },
);

export interface TestimonialEntry {
  id: string;
  name: string;
  city: string | null;
  quote: string;
  photoUrl: string | null;
  homePhotoUrl: string | null;
  rating: number | null;
  /** Set for an approved buyer review (owner request 2026-10-18): the painting they bought. */
  painting: { slug: string; title: string } | null;
}

/** Home reviews: approved buyer reviews and the owners' testimonials (lib/home-reviews.ts). */
export const getTestimonials = unstable_cache(
  (locale: Locale) =>
    withBuildFallback(async () => {
      const [rows, reviews] = await Promise.all([
        getPrisma().testimonial.findMany({
          where: { isPublished: true },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          take: HOME_REVIEWS_LIMIT,
        }),
        readLatestReviews(HOME_REVIEWS_LIMIT),
      ]);
      const testimonials: TestimonialEntry[] = rows.map((row) => ({
        id: row.id,
        name: pick(locale, row.name, null),
        city: row.city,
        quote: pick(locale, row.quoteEn, row.quoteHi),
        photoUrl: row.photoUrl,
        homePhotoUrl: row.homePhotoUrl,
        rating: row.rating,
        painting: null,
      }));
      const buyers: TestimonialEntry[] = reviews.map((review) => ({
        id: `review-${review.id}`,
        name: review.name,
        city: review.city,
        quote: review.body,
        photoUrl: null,
        homePhotoUrl: review.photoUrl,
        rating: review.rating,
        painting: {
          slug: review.painting.slug,
          title: pick(locale, review.painting.titleEn, review.painting.titleHi),
        },
      }));
      return mergeHomeReviews(buyers, testimonials);
    }, [] as TestimonialEntry[]),
  ["testimonials"],
  { tags: [CACHE_TAGS.testimonials, CACHE_TAGS.reviews], revalidate: REVALIDATE },
);
