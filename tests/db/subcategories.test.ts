import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { categoryInputSchema } from "@/lib/validations/content";
import { shopQuerySchema } from "@/lib/validations/catalog";
import { readCategoryTiles, readPainting, readShopPage } from "@/services/catalog";
import {
  createCategory,
  deleteCategory,
  setCategoryActive,
  treeOrder,
  updateCategory,
} from "@/services/categories";
import { resolveReportRange } from "@/lib/report-range";
import { computeSalesReport } from "@/services/dashboard";
import { hasDatabase } from "../helpers/db";

// Sub-categories, one level (owner request 2026-10-18), on real rows ("zz-test-" prefix,
// removed afterwards): the shop and tiles include sub-categories, the one-level rules, delete and
// switch-off behaviour, and the painting breadcrumb.

vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});

const PREFIX = "zz-test-subcat-";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);
const slug = (name: string) => `${PREFIX}${name}-${run}`;
const ids = { devi: "", lakshmi: "", other: "" };

const input = (name: string, extra: Record<string, unknown> = {}) =>
  categoryInputSchema.parse({ nameEn: `Zz ${name}`, slug: slug(name), ...extra });

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError
      ? `${error.code}:${error.fields?.parentId ?? ""}`
      : String(error);
  }
}

async function painting(name: string, categoryId: string) {
  return prisma.painting.create({
    data: {
      slug: slug(name),
      titleEn: `Zz ${name}`,
      categoryId,
      price: 100_000,
      widthCm: 30,
      heightCm: 40,
      material: "Gold foil on board",
      images: { create: { url: "/placeholders/painting-red.webp", sortOrder: 0 } },
    },
  });
}

describe("treeOrder", () => {
  it("puts each sub-category right after its main category", () => {
    const rows = [
      { id: "a", parentId: null },
      { id: "b", parentId: "c" },
      { id: "c", parentId: null },
      { id: "d", parentId: "a" },
    ];
    expect(treeOrder(rows).map((row) => row.id)).toEqual(["a", "d", "c", "b"]);
  });
});

describe.skipIf(!hasDatabase)("sub-categories", () => {
  beforeAll(async () => {
    ids.devi = (await createCategory(input("devi"))).id;
    ids.lakshmi = (await createCategory(input("lakshmi", { parentId: ids.devi }))).id;
    ids.other = (await createCategory(input("other"))).id;
    await painting("in-devi", ids.devi);
    await painting("in-lakshmi", ids.lakshmi);
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { orderNumber: { startsWith: `ZZSC-${run}` } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.updateMany({
      where: { slug: { startsWith: PREFIX } },
      data: { parentId: null },
    });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  });

  it("dashboard report: a category counts its sub-categories' paintings, not the rest of the order", async () => {
    const user = await prisma.user.create({
      data: { email: `${PREFIX}buyer-${run}@example.com`, name: "Zz buyer" },
    });
    const lakshmi = await prisma.painting.findUniqueOrThrow({
      where: { slug: slug("in-lakshmi") },
    });
    const outside = await painting("outside", ids.other);
    const item = (paintingId: string, unitPrice: number) => ({
      paintingId,
      titleSnapshot: "Zz",
      slugSnapshot: "zz",
      sizeSnapshot: "30 × 40 cm",
      materialSnapshot: "Gold foil",
      unitPrice,
      quantity: 1,
    });
    await prisma.order.create({
      data: {
        orderNumber: `ZZSC-${run}-1`,
        userId: user.id,
        status: "PLACED",
        paymentStatus: "PAID",
        placedAt: new Date(),
        addressSnapshot: {},
        shippingZone: "BIHAR",
        subtotal: 300_000,
        shippingCharge: 15_000,
        total: 315_000,
        items: { create: [item(lakshmi.id, 100_000), item(outside.id, 200_000)] },
      },
    });
    const today = resolveReportRange({ period: "today" });
    const devi = await computeSalesReport(today, ids.devi);
    // Only the Lakshmi painting (a sub-category of Devi), before shipping.
    expect(devi).toMatchObject({ total: 100_000, orders: 1, paintingsSold: 1, customPayments: 0 });
    expect(devi.byCategory).toEqual([{ name: "Zz lakshmi", total: 100_000, paintings: 1 }]);
    expect((await computeSalesReport(today, ids.other)).total).toBe(200_000);
    // Without a category the whole order total counts, and categories group by main category.
    const all = await computeSalesReport(today);
    expect(all.total).toBeGreaterThanOrEqual(315_000);
    expect(all.byCategory.find((row) => row.name === "Zz devi")?.total).toBe(100_000);
  });

  it("the shop: a main category includes its sub-categories, a sub-category only itself", async () => {
    const titles = async (category: string) =>
      (await readShopPage(shopQuerySchema.parse({ category }), "en")).items
        .map((item) => item.title)
        .sort();
    expect(await titles(slug("devi"))).toEqual(["Zz in-devi", "Zz in-lakshmi"]);
    expect(await titles(slug("lakshmi"))).toEqual(["Zz in-lakshmi"]);
  });

  it("tiles: the main category counts its sub-categories and comes right before them", async () => {
    const tiles = (await readCategoryTiles("en")).filter((tile) => tile.slug.startsWith(PREFIX));
    expect(tiles.map((tile) => [tile.slug, tile.count, tile.parentSlug])).toEqual([
      [slug("devi"), 2, null],
      [slug("lakshmi"), 1, slug("devi")],
      // "outside" was added to it by the report test above.
      [slug("other"), 1, null],
    ]);
  });

  it("the painting page knows the main category for the breadcrumb", async () => {
    const detail = await readPainting(slug("in-lakshmi"), "en");
    expect(detail?.categoryParent).toEqual({ slug: slug("devi"), name: "Zz devi" });
    expect((await readPainting(slug("in-devi"), "en"))?.categoryParent).toBeNull();
  });

  it("one level only", async () => {
    // A sub-category cannot be a parent.
    expect(await codeOf(createCategory(input("deep", { parentId: ids.lakshmi })))).toBe(
      "VALIDATION_ERROR:Sub-categories go only one level deep: choose a main category.",
    );
    // A main category with sub-categories cannot become a sub-category.
    expect(await codeOf(updateCategory(ids.devi, input("devi", { parentId: ids.other })))).toBe(
      "VALIDATION_ERROR:This category has sub-categories, so it must stay a main category.",
    );
    expect(await codeOf(updateCategory(ids.other, input("other", { parentId: ids.other })))).toBe(
      "VALIDATION_ERROR:A category cannot be inside itself.",
    );
  });

  it("a main category with sub-categories cannot be deleted; switching it off switches them off", async () => {
    expect(await codeOf(deleteCategory(ids.devi))).toBe("CONFLICT:");
    await setCategoryActive(ids.devi, false);
    expect((await prisma.category.findUniqueOrThrow({ where: { id: ids.lakshmi } })).isActive).toBe(
      false,
    );
    await setCategoryActive(ids.devi, true);
    await setCategoryActive(ids.lakshmi, true);
  });
});
