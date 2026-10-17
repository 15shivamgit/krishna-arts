import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { readSimilarPaintings } from "@/services/catalog";
import { hasDatabase } from "../helpers/db";

// "You may also like": same category first, then the closest price elsewhere; never the painting
// itself, never twice. Prices are far from the seed's so the order is predictable.

const PREFIX = "zz-test-similar-";
const run = Math.random().toString(36).slice(2, 7);
const prisma = getPrisma();
const cats = { a: "", b: "" };

async function painting(name: string, categoryId: string, price: number, stock = 1) {
  return prisma.painting.create({
    data: {
      slug: `${PREFIX}${name}-${run}`,
      titleEn: `Similar ${name}`,
      categoryId,
      price,
      stock,
      widthCm: 30,
      heightCm: 40,
      material: "Gold foil on canvas",
      images: { create: { url: "/placeholders/painting-red.webp", sortOrder: 0 } },
    },
  });
}

describe.skipIf(!hasDatabase)("similar paintings", () => {
  beforeAll(async () => {
    cats.a = (
      await prisma.category.create({ data: { nameEn: "Zz A", slug: `${PREFIX}a-${run}` } })
    ).id;
    cats.b = (
      await prisma.category.create({ data: { nameEn: "Zz B", slug: `${PREFIX}b-${run}` } })
    ).id;
    await painting("main", cats.a, 9_876_500);
    await painting("same", cats.a, 100_000);
    await painting("same-sold", cats.a, 9_876_000, 0);
    await painting("near", cats.b, 9_800_000);
    await painting("far", cats.b, 9_000_000);
  });

  afterAll(async () => {
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  });

  it("same category first, then the closest price, without repeats", async () => {
    const list = await readSimilarPaintings(
      `${PREFIX}main-${run}`,
      `${PREFIX}a-${run}`,
      9_876_500,
      "en",
      3,
    );
    expect(list.map((card) => card.title)).toEqual(["Similar same", "Similar near", "Similar far"]);
    const all = await readSimilarPaintings(
      `${PREFIX}main-${run}`,
      `${PREFIX}a-${run}`,
      9_876_500,
      "en",
    );
    const slugs = all.map((card) => card.slug);
    expect(slugs).not.toContain(`${PREFIX}main-${run}`);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(all.length).toBeLessThanOrEqual(8);
    // Available paintings come before any sold one.
    const firstSold = all.findIndex((card) => card.sold);
    if (firstSold !== -1) expect(all.slice(firstSold).every((card) => card.sold)).toBe(true);
  });
});
