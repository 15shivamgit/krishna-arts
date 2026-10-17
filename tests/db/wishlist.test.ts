import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { setProfilePhoto } from "@/services/auth";
import {
  addToWishlist,
  getViewer,
  listWishlist,
  listWishlistIds,
  removeFromWishlist,
} from "@/services/wishlist";
import { hasDatabase } from "../helpers/db";

// Wishlist and header viewer on real rows ("zz-test-wish-" prefix, removed afterwards).

let session: { user: { id: string; role: string; email: string; name: string } } | null = null;
vi.mock("next-auth", async () => {
  const actual = await vi.importActual<typeof import("next-auth")>("next-auth");
  return { ...actual, getServerSession: async () => session };
});

const PREFIX = "zz-test-wish-";
const CLOUD = "zztestcloud";
const run = Math.random().toString(36).slice(2, 7);
const prisma = getPrisma();
const ids = { user: "", category: "", shown: "", hidden: "" };

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : String(error);
  }
}

describe.skipIf(!hasDatabase)("wishlist and viewer", () => {
  beforeAll(async () => {
    process.env.CLOUDINARY_CLOUD_NAME = CLOUD;
    resetEnvCache();
    ids.user = (
      await prisma.user.create({
        data: { email: `${PREFIX}${run}@example.com`, name: "Meera Devi" },
      })
    ).id;
    ids.category = (
      await prisma.category.create({ data: { nameEn: "Zz", slug: `${PREFIX}cat-${run}` } })
    ).id;
    const painting = (name: string, isPublished: boolean) =>
      prisma.painting.create({
        data: {
          slug: `${PREFIX}${name}-${run}`,
          titleEn: `Wish ${name}`,
          categoryId: ids.category,
          price: 500_000,
          stock: 1,
          widthCm: 30,
          heightCm: 40,
          material: "Gold foil on canvas",
          isPublished,
          images: { create: { url: "/placeholders/painting-red.webp", sortOrder: 0 } },
        },
      });
    ids.shown = (await painting("shown", true)).id;
    ids.hidden = (await painting("hidden", false)).id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  });

  it("saves a public painting once, refuses hidden ones, and removes", async () => {
    await addToWishlist(ids.user, ids.shown);
    await addToWishlist(ids.user, ids.shown);
    expect(await listWishlistIds(ids.user)).toEqual([ids.shown]);
    expect(await codeOf(addToWishlist(ids.user, ids.hidden))).toBe("NOT_FOUND");
    expect((await listWishlist(ids.user, "en"))[0]).toMatchObject({ title: "Wish shown" });

    // A painting hidden after it was saved drops out of the list.
    await prisma.painting.update({ where: { id: ids.shown }, data: { isPublished: false } });
    expect(await listWishlistIds(ids.user)).toEqual([]);
    await prisma.painting.update({ where: { id: ids.shown }, data: { isPublished: true } });

    await removeFromWishlist(ids.user, ids.shown);
    await removeFromWishlist(ids.user, ids.shown);
    expect(await listWishlistIds(ids.user)).toEqual([]);
  });

  it("the viewer API tells the header who is signed in", async () => {
    await addToWishlist(ids.user, ids.shown);
    const { GET } = await import("@/app/api/viewer/route");
    const call = async () =>
      (
        await (
          GET as unknown as (
            r: Request,
            c: { params: Promise<Record<string, string>> },
          ) => Promise<Response>
        )(new Request("http://localhost:3000/api/viewer"), { params: Promise.resolve({}) })
      ).json();
    session = null;
    expect((await call()).data).toEqual({ user: null, wishlist: [] });
    session = { user: { id: ids.user, role: "CUSTOMER", email: "m@example.com", name: "Meera" } };
    expect((await call()).data).toEqual({
      user: { name: "Meera Devi", image: null },
      wishlist: [ids.shown],
    });
    expect(await getViewer(null)).toEqual({ user: null, wishlist: [] });
  });

  it("a profile photo must come from our avatars folder", async () => {
    expect(await codeOf(setProfilePhoto(ids.user, "https://evil.example/me.jpg"))).toBe(
      "VALIDATION_ERROR",
    );
    const photo = `https://res.cloudinary.com/${CLOUD}/image/upload/v1/krishna-arts/avatars/abc123.jpg`;
    await setProfilePhoto(ids.user, photo);
    expect((await getViewer(ids.user)).user?.image).toBe(photo);
    await setProfilePhoto(ids.user, null);
    expect((await getViewer(ids.user)).user?.image).toBeNull();
  });
});
