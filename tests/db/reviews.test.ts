import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { reviewInputSchema } from "@/lib/validations/review";
import { getAdminBadges } from "@/services/messages";
import {
  myReviews,
  readLatestReviews,
  readPaintingReviews,
  submitReview,
} from "@/services/reviews";
import { hasDatabase } from "../helpers/db";

// Painting reviews (owner request 2026-10-18) on real rows ("zz-test-" prefix, removed
// afterwards): only the buyer of a delivered painting may review it, once; nothing is public
// until an admin approves it; an edit goes back for approval.

// Hoisted: services/reviews.ts (imported above) loads next/cache before this file's body runs.
const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag, revalidatePath: vi.fn() };
});

let session: { user: { id: string; role: string; email: string; name: string } } | null = null;
vi.mock("next-auth", async () => {
  const actual = await vi.importActual<typeof import("next-auth")>("next-auth");
  return { ...actual, getServerSession: async () => session };
});
vi.spyOn(console, "warn").mockImplementation(() => undefined);

type Handler = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Promise<Response>;

const PREFIX = "zz-test-reviews-";
const CLOUD = "zztestcloud";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);
const ids = { buyer: "", stranger: "", admin: "", category: "" };
const photo = (name: string) =>
  `https://res.cloudinary.com/${CLOUD}/image/upload/v1712/krishna-arts/reviews/${name}.jpg`;

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : String(error);
  }
}

async function call(
  handler: unknown,
  method: string,
  body?: unknown,
  params: Record<string, string> = {},
) {
  const response = await (handler as Handler)(
    new Request("http://localhost:3000/api/x", {
      method,
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(params) },
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests read many response shapes
  const json = (await response.json()) as { success: boolean; data: any; error?: any };
  return { status: response.status, ...json };
}

let counter = 0;
/** A published painting and the buyer's order for it with the given status. */
async function bought(status: "PLACED" | "DELIVERED" = "DELIVERED", userId = ids.buyer) {
  counter += 1;
  const painting = await prisma.painting.create({
    data: {
      slug: `${PREFIX}p${counter}-${run}`,
      titleEn: `Zz Review Ganesha ${counter}`,
      categoryId: ids.category,
      price: 500_000,
      stock: 0,
      widthCm: 30,
      heightCm: 40,
      material: "Gold foil on canvas",
    },
  });
  const order = await prisma.order.create({
    data: {
      orderNumber: `KA-2098-${run.replace(/\D/g, "").padEnd(3, "1").slice(0, 3)}${String(counter).padStart(3, "0")}`,
      userId,
      status,
      paymentStatus: "PAID",
      addressSnapshot: {
        fullName: "Asha Devi",
        phone: "+919876500001",
        line1: "12 Boring Road",
        line2: null,
        city: "Patna",
        state: "Bihar",
        pincode: "800001",
        country: "IN",
      },
      shippingZone: "BIHAR",
      subtotal: 500_000,
      shippingCharge: 15_000,
      total: 515_000,
      placedAt: new Date(),
      items: {
        create: {
          paintingId: painting.id,
          titleSnapshot: painting.titleEn,
          slugSnapshot: painting.slug,
          sizeSnapshot: "30 × 40 cm",
          materialSnapshot: "Gold foil",
          unitPrice: 500_000,
        },
      },
    },
    include: { items: true },
  });
  return { painting, item: order.items[0]! };
}

const input = (orderItemId: string, extra: Record<string, unknown> = {}) =>
  reviewInputSchema.parse({
    orderItemId,
    rating: 5,
    body: "The gold work glows in our pooja room. Packed very well.",
    ...extra,
  });

describe.skipIf(!hasDatabase)("painting reviews", () => {
  beforeAll(async () => {
    process.env.CLOUDINARY_CLOUD_NAME = CLOUD;
    resetEnvCache();
    const user = (name: string, role: "CUSTOMER" | "ADMIN" = "CUSTOMER") =>
      prisma.user.create({ data: { email: `${PREFIX}${name}-${run}@example.com`, name, role } });
    ids.buyer = (await user("Asha Devi")).id;
    ids.stranger = (await user("Stranger")).id;
    ids.admin = (await user("Admin", "ADMIN")).id;
    ids.category = (
      await prisma.category.create({ data: { nameEn: "Zz reviews", slug: `${PREFIX}cat-${run}` } })
    ).id;
  });

  beforeEach(() => {
    revalidateTag.mockClear();
    session = null;
  });

  afterAll(async () => {
    process.env.CLOUDINARY_CLOUD_NAME = "";
    resetEnvCache();
    const users = (
      await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    await prisma.review.deleteMany({ where: { userId: { in: users } } });
    await prisma.order.deleteMany({ where: { userId: { in: users } } });
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  });

  it("only the buyer of a delivered painting can review it", async () => {
    const placed = await bought("PLACED");
    expect(await codeOf(submitReview(ids.buyer, input(placed.item.id)))).toBe("FORBIDDEN");

    const delivered = await bought("DELIVERED");
    expect(await codeOf(submitReview(ids.stranger, input(delivered.item.id)))).toBe("FORBIDDEN");
    expect(
      await codeOf(
        submitReview(
          ids.buyer,
          input(delivered.item.id, { photoUrl: "https://evil.example/a.jpg" }),
        ),
      ),
    ).toBe("VALIDATION_ERROR");
    expect(await prisma.review.count({ where: { paintingId: delivered.painting.id } })).toBe(0);
  });

  it("a new review waits for approval; approving shows it on the painting and home", async () => {
    const { painting, item } = await bought();
    const pendingBefore = (await getAdminBadges()).pendingReviews;
    const review = await submitReview(ids.buyer, input(item.id, { photoUrl: photo("wall") }));
    expect(review).toMatchObject({ status: "PENDING", rating: 5, photoUrl: photo("wall") });
    expect((await getAdminBadges()).pendingReviews).toBe(pendingBefore + 1);
    expect((await readPaintingReviews(painting.id)).count).toBe(0);
    expect((await myReviews(ids.buyer, [painting.id]))[painting.id]?.status).toBe("PENDING");

    session = { user: { id: ids.admin, role: "ADMIN", email: "a@example.com", name: "Admin" } };
    const route = await import("@/app/api/admin/reviews/[id]/route");
    const approved = await call(route.PATCH, "PATCH", { status: "APPROVED" }, { id: review.id });
    expect(approved.status).toBe(200);
    expect(revalidateTag.mock.calls.map((args) => String(args[0]))).toEqual(
      expect.arrayContaining(["reviews", `painting:${painting.slug}`]),
    );

    const shown = await readPaintingReviews(painting.id);
    expect(shown).toMatchObject({ count: 1, average: 5 });
    expect(shown.items[0]).toMatchObject({
      name: "Asha D.",
      city: "Patna",
      photoUrl: photo("wall"),
    });
    expect(JSON.stringify(shown)).not.toContain("example.com");
    expect((await readLatestReviews(50)).map((entry) => entry.id)).toContain(review.id);

    const list = await import("@/app/api/admin/reviews/route");
    const pendingList = await call(list.GET, "GET");
    expect(pendingList.data.map((row: { id: string }) => row.id)).not.toContain(review.id);
  });

  it("one review per painting: writing again edits it and sends it back for approval", async () => {
    const { painting, item } = await bought();
    const first = await submitReview(ids.buyer, input(item.id));
    await prisma.review.update({
      where: { id: first.id },
      data: { status: "APPROVED", approvedAt: new Date() },
    });
    expect((await readPaintingReviews(painting.id)).count).toBe(1);

    const edited = await submitReview(
      ids.buyer,
      input(item.id, { rating: 3, body: "Frame corner was slightly loose." }),
    );
    expect(edited).toMatchObject({ id: first.id, rating: 3, status: "PENDING" });
    expect(await prisma.review.count({ where: { paintingId: painting.id } })).toBe(1);
    expect((await readPaintingReviews(painting.id)).count).toBe(0);
    expect(revalidateTag.mock.calls.map((args) => String(args[0]))).toContain("reviews");
  });

  it("hiding and deleting take a review off the website", async () => {
    const { painting, item } = await bought();
    const review = await submitReview(ids.buyer, input(item.id, { rating: 4 }));
    session = { user: { id: ids.admin, role: "ADMIN", email: "a@example.com", name: "Admin" } };
    const route = await import("@/app/api/admin/reviews/[id]/route");
    await call(route.PATCH, "PATCH", { status: "APPROVED" }, { id: review.id });
    expect((await readPaintingReviews(painting.id)).average).toBe(4);

    const hidden = await call(route.PATCH, "PATCH", { status: "REJECTED" }, { id: review.id });
    expect(hidden.status).toBe(200);
    expect((await readPaintingReviews(painting.id)).count).toBe(0);
    expect((await readLatestReviews(50)).map((entry) => entry.id)).not.toContain(review.id);

    expect(
      (await call(route.PATCH, "PATCH", { status: "PENDING" }, { id: review.id })).status,
    ).toBe(400);
    const deleted = await call(route.DELETE, "DELETE", undefined, { id: review.id });
    expect(deleted.status).toBe(200);
    expect(await prisma.review.count({ where: { id: review.id } })).toBe(0);
    expect((await call(route.DELETE, "DELETE", undefined, { id: review.id })).status).toBe(404);
  });

  it("POST /api/reviews needs a signed-in buyer", async () => {
    const { item } = await bought();
    const route = await import("@/app/api/reviews/route");
    const body = { orderItemId: item.id, rating: 5, body: "Lovely painting, thank you!" };
    expect((await call(route.POST, "POST", body)).status).toBe(401);

    session = { user: { id: ids.stranger, role: "CUSTOMER", email: "s@example.com", name: "S" } };
    const refused = await call(route.POST, "POST", body);
    expect(refused.status).toBe(403);
    expect(refused.error.fields).toEqual({ _: "validation.reviewNotAllowed" });

    session = { user: { id: ids.buyer, role: "CUSTOMER", email: "b@example.com", name: "Asha" } };
    const created = await call(route.POST, "POST", body);
    expect(created.status).toBe(201);
    expect(created.data.status).toBe("PENDING");
  });

  it("the database keeps ratings between 1 and 5", async () => {
    const { painting, item } = await bought();
    await expect(
      prisma.review.create({
        data: {
          paintingId: painting.id,
          userId: ids.buyer,
          orderItemId: item.id,
          rating: 6,
          body: "x".repeat(20),
          displayName: "Zz",
        },
      }),
    ).rejects.toThrow();
  });
});
