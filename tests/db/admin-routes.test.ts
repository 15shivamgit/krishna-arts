import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import { hasDatabase } from "../helpers/db";

// Drives the real admin route handlers as a signed-in admin and checks two things for every
// mutation: it works end to end, and it revalidates the cache tags the storefront reads
// (06-admin-module.md, "Live update rule"). Rows are created under "zz-test-" and removed after.

const revalidateTag = vi.fn();
const revalidatePath = vi.fn();
vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag, revalidatePath };
});

let session: { user: { id: string; role: string; email: string; name: string } } | null = null;
vi.mock("next-auth", async () => {
  const actual = await vi.importActual<typeof import("next-auth")>("next-auth");
  return { ...actual, getServerSession: async () => session };
});

type Handler = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Promise<Response>;

const PREFIX = "zz-test-routes-";
const IMAGE = "/placeholders/painting-navy.webp";

async function call(
  handler: unknown,
  method: string,
  body?: unknown,
  params: Record<string, string> = {},
) {
  const response = await (handler as Handler)(
    new Request("http://localhost:3000/api/admin/x", {
      method,
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(params) },
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests read many response shapes
  const json = (await response.json()) as { success: boolean; data: any; error?: unknown };
  return { status: response.status, ...json };
}

function tags(): string[] {
  return revalidateTag.mock.calls.map((args) => String(args[0]));
}

function expectStorefrontRefreshed() {
  expect(revalidatePath).toHaveBeenCalledWith("/[locale]", "layout");
}

describe.skipIf(!hasDatabase)("admin routes: mutations work and revalidate their tags", () => {
  const prisma = getPrisma();
  let originalCity: Prisma.JsonValue | undefined;

  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: { email: `${PREFIX}${Date.now()}@example.com`, name: "Route Admin", role: "ADMIN" },
    });
    session = { user: { id: admin.id, role: "ADMIN", email: admin.email, name: admin.name } };
    originalCity = (await prisma.setting.findUnique({ where: { key: "site.city" } }))?.value;
  });

  afterAll(async () => {
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.banner.deleteMany({ where: { titleEn: { startsWith: PREFIX } } });
    await prisma.mediaItem.deleteMany({ where: { titleEn: { startsWith: PREFIX } } });
    await prisma.testimonial.deleteMany({ where: { name: { startsWith: PREFIX } } });
    await prisma.contactMessage.deleteMany({ where: { name: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
    if (originalCity === undefined) {
      await prisma.setting.deleteMany({ where: { key: "site.city" } });
    } else {
      await prisma.setting.update({
        where: { key: "site.city" },
        data: { value: originalCity as Prisma.InputJsonValue },
      });
    }
  });

  beforeEach(() => {
    revalidateTag.mockClear();
    revalidatePath.mockClear();
  });

  let categoryId = "";
  let paintingId = "";
  let paintingSlug = "";

  it("categories: create, edit, switch off, reorder, delete", async () => {
    const collection = await import("@/app/api/admin/categories/route");
    const item = await import("@/app/api/admin/categories/[id]/route");
    const reorder = await import("@/app/api/admin/categories/reorder/route");

    const created = await call(collection.POST, "POST", {
      nameEn: "Route test category",
      slug: `${PREFIX}category`,
      imageUrl: IMAGE,
    });
    expect(created.status).toBe(201);
    categoryId = created.data.id;
    expect(tags()).toEqual(expect.arrayContaining(["categories", "paintings"]));
    expectStorefrontRefreshed();

    for (const [method, handler, body, params] of [
      [
        "PATCH",
        item.PATCH,
        { nameEn: "Route test category 2", slug: `${PREFIX}category`, imageUrl: "" },
        { id: categoryId },
      ],
      ["PATCH", item.PATCH, { enabled: false }, { id: categoryId }],
      ["POST", reorder.POST, { ids: [categoryId] }, {}],
    ] as const) {
      revalidateTag.mockClear();
      const result = await call(handler, method, body, params);
      expect(result.status, JSON.stringify(result.error)).toBe(200);
      expect(tags()).toContain("categories");
    }
    const row = await prisma.category.findUnique({ where: { id: categoryId } });
    expect(row).toMatchObject({ nameEn: "Route test category 2", isActive: false, imageUrl: null });
  });

  it("paintings: create, toggle, edit, mark sold, delete", async () => {
    const collection = await import("@/app/api/admin/paintings/route");
    const item = await import("@/app/api/admin/paintings/[id]/route");
    const stock = await import("@/app/api/admin/paintings/[id]/stock/route");
    const payload = {
      titleEn: "Route test painting",
      slug: `${PREFIX}painting`,
      categoryId,
      isPublished: true,
      price: 1_850_000,
      stock: 1,
      widthCm: 45.7,
      heightCm: 61,
      material: "Gold foil on canvas",
      dispatchDays: 3,
      images: [{ url: IMAGE, alt: "Front" }],
    };

    const created = await call(collection.POST, "POST", payload);
    expect(created.status, JSON.stringify(created.error)).toBe(201);
    paintingId = created.data.id;
    paintingSlug = created.data.slug;
    expect(tags()).toEqual(
      expect.arrayContaining(["paintings", `painting:${paintingSlug}`, "dashboard"]),
    );
    expectStorefrontRefreshed();

    // Same slug again: a clear message on the slug field. No slug: one is made with a suffix.
    const duplicate = await call(collection.POST, "POST", payload);
    expect(duplicate.status).toBe(409);
    expect((duplicate.error as { fields: Record<string, string> }).fields.slug).toMatch(
      /already used/,
    );
    const auto = await call(collection.POST, "POST", {
      ...payload,
      slug: "",
      titleEn: `${PREFIX}painting`,
    });
    expect(auto.data.slug).toBe(`${PREFIX}painting-2`);
    await call(item.DELETE, "DELETE", undefined, { id: auto.data.id });

    revalidateTag.mockClear();
    const toggled = await call(item.PATCH, "PATCH", { isFeatured: true }, { id: paintingId });
    expect(toggled.data.isFeatured).toBe(true);
    expect(tags()).toContain(`painting:${paintingSlug}`);

    // A slug change revalidates the old and the new painting page.
    revalidateTag.mockClear();
    const current = await call(item.GET, "GET", undefined, { id: paintingId });
    const edited = await call(
      item.PATCH,
      "PATCH",
      { ...payload, slug: `${PREFIX}painting-renamed`, expectedUpdatedAt: current.data.updatedAt },
      { id: paintingId },
    );
    expect(edited.status, JSON.stringify(edited.error)).toBe(200);
    expect(tags()).toEqual(
      expect.arrayContaining([`painting:${paintingSlug}`, `painting:${PREFIX}painting-renamed`]),
    );
    paintingSlug = `${PREFIX}painting-renamed`;

    // The form copy from before the edit is now stale: the second save is refused.
    const stale = await call(
      item.PATCH,
      "PATCH",
      { ...payload, slug: paintingSlug, expectedUpdatedAt: current.data.updatedAt },
      { id: paintingId },
    );
    expect(stale.status).toBe(409);

    revalidateTag.mockClear();
    const sold = await call(
      stock.POST,
      "POST",
      { action: "sold", note: "Patna mela" },
      { id: paintingId },
    );
    expect(sold.data).toEqual({ slug: paintingSlug, stock: 0 });
    expect(tags()).toContain(`painting:${paintingSlug}`);
    const movement = await prisma.stockMovement.findFirst({
      where: { paintingId, reason: "SOLD_OFFLINE" },
    });
    expect(movement).toMatchObject({ change: -1, note: "Patna mela", adminId: session!.user.id });

    revalidateTag.mockClear();
    const deleted = await call(item.DELETE, "DELETE", undefined, { id: paintingId });
    expect(deleted.status).toBe(200);
    expect(tags()).toContain("paintings");
    const row = await prisma.painting.findUnique({ where: { id: paintingId } });
    expect(row?.deletedAt).not.toBeNull();
    expect(row?.isPublished).toBe(false);
  });

  it("deleting a category that paintings use is refused with the count", async () => {
    const live = await prisma.painting.create({
      data: {
        slug: `${PREFIX}guard`,
        titleEn: "Guard",
        categoryId,
        price: 100_000,
        widthCm: 30,
        heightCm: 40,
        material: "Gold foil on board",
      },
    });
    const item = await import("@/app/api/admin/categories/[id]/route");
    const blocked = await call(item.DELETE, "DELETE", undefined, { id: categoryId });
    expect(blocked.status).toBe(409);
    expect(JSON.stringify(blocked.error)).toContain("1 painting uses this category");

    await prisma.painting.update({ where: { id: live.id }, data: { deletedAt: new Date() } });
    revalidateTag.mockClear();
    const removed = await call(item.DELETE, "DELETE", undefined, { id: categoryId });
    expect(removed.status).toBe(200);
    expect(tags()).toContain("categories");
  });

  const ROUTES = {
    banners: () =>
      Promise.all([
        import("@/app/api/admin/banners/route"),
        import("@/app/api/admin/banners/[id]/route"),
        import("@/app/api/admin/banners/reorder/route"),
      ]),
    media: () =>
      Promise.all([
        import("@/app/api/admin/media/route"),
        import("@/app/api/admin/media/[id]/route"),
        import("@/app/api/admin/media/reorder/route"),
      ]),
    testimonials: () =>
      Promise.all([
        import("@/app/api/admin/testimonials/route"),
        import("@/app/api/admin/testimonials/[id]/route"),
        import("@/app/api/admin/testimonials/reorder/route"),
      ]),
  };

  const contentCases = [
    {
      area: "banners",
      tag: "banners",
      body: { imageUrl: IMAGE, titleEn: `${PREFIX}banner`, isActive: false },
    },
    {
      area: "media",
      tag: "media",
      body: { type: "NEWS", titleEn: `${PREFIX}media`, url: "https://youtu.be/dQw4w9WgXcQ" },
    },
    {
      area: "testimonials",
      tag: "testimonials",
      body: { name: `${PREFIX}buyer`, quoteEn: "Beautiful painting, well packed." },
    },
  ] as const;

  for (const { area, tag, body } of contentCases) {
    it(`${area}: create, edit, switch, reorder, delete revalidate "${tag}"`, async () => {
      const [collection, item, reorder] = (await ROUTES[area]()) as [
        Record<string, unknown>,
        Record<string, unknown>,
        Record<string, unknown>,
      ];

      const created = await call(collection.POST, "POST", body);
      expect(created.status, JSON.stringify(created.error)).toBe(201);
      expect(tags()).toContain(tag);
      expectStorefrontRefreshed();
      const id = created.data.id as string;

      for (const [handler, method, payload, params] of [
        [item.PATCH, "PATCH", body, { id }],
        [item.PATCH, "PATCH", { enabled: false }, { id }],
        [reorder.POST, "POST", { ids: [id] }, {}],
        [item.DELETE, "DELETE", undefined, { id }],
      ] as const) {
        revalidateTag.mockClear();
        const result = await call(handler, method, payload, params);
        expect(result.status, `${method} ${JSON.stringify(result.error)}`).toBe(200);
        expect(tags()).toContain(tag);
      }
    });
  }

  it("banners: a fourth active banner is refused", async () => {
    const collection = await import("@/app/api/admin/banners/route");
    const active = await prisma.banner.count({ where: { isActive: true } });
    for (let index = active; index < 3; index += 1) {
      const filler = await call(collection.POST, "POST", {
        imageUrl: IMAGE,
        titleEn: `${PREFIX}filler-${index}`,
      });
      expect(filler.status).toBe(201);
    }
    const fourth = await call(collection.POST, "POST", {
      imageUrl: IMAGE,
      titleEn: `${PREFIX}fourth`,
    });
    expect(fourth.status).toBe(400);
    expect(JSON.stringify(fourth.error)).toContain("Only 3 banners can be active");
  });

  it("settings: saving a key revalidates settings; a bad value names the field", async () => {
    const route = await import("@/app/api/admin/settings/route");
    const saved = await call(route.PUT, "PUT", { values: { "site.city": "Patna, Bihar" } });
    expect(saved.status).toBe(200);
    expect(saved.data["site.city"]).toBe("Patna, Bihar");
    expect(tags()).toContain("settings");
    expectStorefrontRefreshed();

    revalidateTag.mockClear();
    const bad = await call(route.PUT, "PUT", {
      values: { "site.email": "not-an-email", "home.trustChips": [{ en: "x".repeat(41), hi: "" }] },
    });
    expect(bad.status).toBe(400);
    const fields = (bad.error as { fields: Record<string, string> }).fields;
    expect(Object.keys(fields)).toEqual(
      expect.arrayContaining(["site.email", "home.trustChips.0.en"]),
    );
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("messages: mark read and delete revalidate the dashboard", async () => {
    const message = await prisma.contactMessage.create({
      data: {
        name: `${PREFIX}visitor`,
        email: "visitor@example.com",
        message: "Do you ship to Delhi?",
      },
    });
    const item = await import("@/app/api/admin/messages/[id]/route");
    const read = await call(item.PATCH, "PATCH", { isRead: true }, { id: message.id });
    expect(read.status).toBe(200);
    expect(tags()).toContain("dashboard");
    const deleted = await call(item.DELETE, "DELETE", undefined, { id: message.id });
    expect(deleted.status).toBe(200);
    expect(await prisma.contactMessage.count({ where: { id: message.id } })).toBe(0);
  });
});
