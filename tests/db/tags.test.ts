import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { shopQuerySchema } from "@/lib/validations/catalog";
import { paintingInputSchema } from "@/lib/validations/painting";
import { readPainting, readShopPage } from "@/services/catalog";
import { createPainting, getAdminPainting, updatePainting } from "@/services/paintings";
import { hasDatabase } from "../helpers/db";

// Painting hashtags (owner request 2026-10-18) on real rows ("zz-test-" prefix, removed
// afterwards): saved in order through the admin service, shown on the painting, the shop's tag
// filter, and search.

vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});

const PREFIX = "zz-test-tags-";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);
const tag = (name: string) => `zz${run}${name}`;
const ids = { admin: "", category: "", painting: "" };

describe.skipIf(!hasDatabase)("painting hashtags", () => {
  beforeAll(async () => {
    ids.admin = (
      await prisma.user.create({
        data: { email: `${PREFIX}admin-${run}@example.com`, name: "Zz admin", role: "ADMIN" },
      })
    ).id;
    ids.category = (
      await prisma.category.create({ data: { nameEn: "Zz tags", slug: `${PREFIX}cat-${run}` } })
    ).id;
  });

  afterAll(async () => {
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.tag.deleteMany({ where: { slug: { startsWith: `zz${run}` } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  });

  const form = (tags: string[]) =>
    paintingInputSchema.parse({
      titleEn: "Zz Tagged Ganesha",
      slug: `${PREFIX}ganesha-${run}`,
      categoryId: ids.category,
      price: 700_000,
      stock: 1,
      widthCm: 20,
      heightCm: 25,
      material: "Gold foil on board",
      dispatchDays: 3,
      images: [{ url: "/placeholders/painting-red.webp" }],
      tags,
    });

  it("the admin saves hashtags in order, normalised, without repeats", async () => {
    const created = await createPainting(
      form([`#${tag("Diwali")}`, tag("gift"), `#${tag("diwali")}`]),
      ids.admin,
    );
    ids.painting = created.id;
    expect((await getAdminPainting(created.id)).tags).toEqual([tag("diwali"), tag("gift")]);

    const current = await getAdminPainting(created.id);
    await updatePainting(
      created.id,
      { ...form([tag("pooja-room"), tag("diwali")]), expectedUpdatedAt: current.updatedAt },
      ids.admin,
    );
    expect((await getAdminPainting(created.id)).tags).toEqual([tag("pooja-room"), tag("diwali")]);
    expect((await readPainting(`${PREFIX}ganesha-${run}`, "en"))?.tags).toEqual([
      tag("pooja-room"),
      tag("diwali"),
    ]);
  });

  it("the shop: ?tag= lists the tag's paintings, and searching a tag finds them", async () => {
    const slugs = async (query: Record<string, string>) =>
      (await readShopPage(shopQuerySchema.parse(query), "en")).items.map((item) => item.slug);
    expect(await slugs({ tag: `#${tag("Diwali")}` })).toEqual([`${PREFIX}ganesha-${run}`]);
    expect(await slugs({ tag: tag("gift") })).toEqual([]);
    expect(await slugs({ search: `#${tag("pooja")}` })).toContain(`${PREFIX}ganesha-${run}`);
  });

  it("refuses more than 10 hashtags", () => {
    const many = Array.from({ length: 11 }, (_, i) => tag(`t${i}`));
    expect(paintingInputSchema.safeParse({ ...form([]), tags: many }).success).toBe(false);
  });
});
