import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { shopQuerySchema } from "@/lib/validations/catalog";
import { contactSchema } from "@/lib/validations/contact";
import { readCategoryTiles, readPainting, readShopPage } from "@/services/catalog";
import { submitContactMessage } from "@/services/contact";
import { hasDatabase } from "../helpers/db";

// Storefront reads on real rows ("zz-test-" prefix, removed afterwards): the one public rule,
// filters, sort and paging, and the contact form service.

vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});
vi.spyOn(console, "warn").mockImplementation(() => undefined);

const PREFIX = "zz-test-catalog-";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);
const slug = (name: string) => `${PREFIX}${name}-${run}`;

describe.skipIf(!hasDatabase)("catalog (storefront reads)", () => {
  let categorySlug = "";

  beforeAll(async () => {
    const category = await prisma.category.create({
      data: { nameEn: "Zz Test", nameHi: "ज़ेड टेस्ट", slug: slug("cat") },
    });
    categorySlug = category.slug;
    const hiddenCategory = await prisma.category.create({
      data: { nameEn: "Zz Hidden", slug: slug("cat-off"), isActive: false },
    });
    const base = {
      categoryId: category.id,
      material: "Gold foil on canvas",
      images: { create: { url: "/placeholders/painting-navy.webp", sortOrder: 0 } },
    };
    const rows = [
      {
        name: "small",
        titleEn: "Zz Small Krishna",
        titleHi: "छोटा कृष्ण",
        price: 300_000,
        widthCm: 30,
        heightCm: 40,
        stock: 1,
      },
      {
        name: "medium",
        titleEn: "Zz Medium Peacock",
        price: 900_000,
        widthCm: 45,
        heightCm: 60,
        stock: 1,
        descriptionEn: "A dancing peacock",
      },
      {
        name: "large",
        titleEn: "Zz Large Ganesha",
        price: 2_500_000,
        widthCm: 80,
        heightCm: 60,
        stock: 1,
      },
      {
        name: "sold",
        titleEn: "Zz Sold Radha",
        price: 500_000,
        widthCm: 30,
        heightCm: 30,
        stock: 0,
      },
      {
        name: "hidden",
        titleEn: "Zz Hidden",
        price: 100_000,
        widthCm: 30,
        heightCm: 30,
        stock: 1,
        isPublished: false,
      },
      {
        name: "deleted",
        titleEn: "Zz Deleted",
        price: 100_000,
        widthCm: 30,
        heightCm: 30,
        stock: 1,
        deletedAt: new Date(),
      },
    ];
    for (const { name, ...data } of rows) {
      await prisma.painting.create({ data: { ...base, ...data, slug: slug(name) } });
    }
    await prisma.painting.create({
      data: {
        ...base,
        categoryId: hiddenCategory.id,
        slug: slug("offcat"),
        titleEn: "Zz In hidden category",
        price: 100_000,
        widthCm: 30,
        heightCm: 30,
      },
    });
  });

  afterAll(async () => {
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.contactMessage.deleteMany({ where: { email: { startsWith: PREFIX } } });
  });

  const shop = (query: Record<string, string>, locale: "en" | "hi" = "en") =>
    readShopPage(shopQuerySchema.parse({ category: categorySlug, ...query }), locale);
  const slugs = async (query: Record<string, string>) =>
    (await shop(query)).items.map((item) =>
      item.slug.replace(`${PREFIX}`, "").replace(`-${run}`, ""),
    );

  it("shows only published, not deleted paintings of active categories; sold only on request", async () => {
    expect((await slugs({})).sort()).toEqual(["large", "medium", "small"]);
    expect((await slugs({ sold: "1" })).sort()).toEqual(["large", "medium", "small", "sold"]);
    expect(await readPainting(slug("hidden"), "en")).toBeNull();
    expect(await readPainting(slug("deleted"), "en")).toBeNull();
    expect(await readPainting(slug("offcat"), "en")).toBeNull();
    // A sold painting keeps its page, marked sold.
    expect((await readPainting(slug("sold"), "en"))?.sold).toBe(true);
  });

  it("filters by size bucket (longer side), price in rupees and search; sorts by price", async () => {
    expect(await slugs({ size: "small" })).toEqual(["small"]);
    expect(await slugs({ size: "medium" })).toEqual(["medium"]);
    expect(await slugs({ size: "large" })).toEqual(["large"]);
    expect((await slugs({ minPrice: "5000", maxPrice: "10000" })).sort()).toEqual(["medium"]);
    expect(await slugs({ search: "peacock" })).toEqual(["medium"]);
    expect(await slugs({ sort: "price-asc" })).toEqual(["small", "medium", "large"]);
    expect(await slugs({ sort: "price-desc" })).toEqual(["large", "medium", "small"]);
    // A bad value in a shared link is ignored, not an error.
    expect((await slugs({ size: "huge", sort: "random", minPrice: "abc" })).length).toBe(3);
  });

  it("pages with a cursor and counts the total on the first page", async () => {
    const first = await shop({ limit: "2", sort: "price-asc" });
    expect(first.meta).toMatchObject({ hasMore: true, total: 3 });
    const second = await shop({ limit: "2", sort: "price-asc", cursor: first.meta.nextCursor! });
    expect(second.items.map((item) => item.price)).toEqual([2_500_000]);
    expect(second.meta.hasMore).toBe(false);
  });

  it("uses Hindi text when present and falls back to English", async () => {
    const page = await shop({ sort: "price-asc" }, "hi");
    expect(page.items[0]).toMatchObject({ title: "छोटा कृष्ण", category: "ज़ेड टेस्ट" });
    expect(page.items[1]?.title).toBe("Zz Medium Peacock");
  });

  it("theme tiles: the admin picture, else the best public painting's first photo", async () => {
    const theme = await prisma.category.create({
      data: { nameEn: "Zz Tiles", slug: slug("tiles") },
    });
    const painting = (name: string, url: string, extra: Record<string, unknown>) =>
      prisma.painting.create({
        data: {
          categoryId: theme.id,
          slug: slug(name),
          titleEn: `Zz ${name}`,
          material: "Gold foil on canvas",
          widthCm: 30,
          heightCm: 40,
          price: 100_000,
          images: { create: { url, sortOrder: 0 } },
          ...extra,
        },
      });
    await painting("tile-dear", "/placeholders/painting-red.webp", { price: 9_000_000 });
    await painting("tile-featured", "/placeholders/painting-teal.webp", { isFeatured: true });
    await painting("tile-hidden", "/placeholders/painting-plum.webp", {
      isFeatured: true,
      price: 99_000_000,
      isPublished: false,
    });

    const tile = async () => (await readCategoryTiles("en")).find((t) => t.slug === theme.slug);
    // Featured beats a higher price; an unpublished painting is never used.
    expect(await tile()).toMatchObject({ image: "/placeholders/painting-teal.webp", count: 2 });

    await prisma.category.update({
      where: { id: theme.id },
      data: { imageUrl: "/placeholders/banner-1.webp" },
    });
    expect((await tile())?.image).toBe("/placeholders/banner-1.webp");
  });

  it("contact form: stores the message; a filled honeypot stores nothing", async () => {
    const input = contactSchema.parse({
      name: "Visitor",
      email: `${PREFIX}${run}@example.com`,
      phone: "98765 43210",
      message: "Do you ship to Delhi?",
    });
    expect(input.phone).toBe("+919876543210");
    await submitContactMessage(input);
    await submitContactMessage({ ...input, website: "http://spam.example" });
    expect(await prisma.contactMessage.count({ where: { email: input.email } })).toBe(1);
    expect(contactSchema.safeParse({ ...input, message: "Hi" }).error?.issues[0]?.message).toBe(
      "validation.messageMin",
    );
  });
});
