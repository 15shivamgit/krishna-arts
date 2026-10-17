import { afterAll, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { blogInputSchema, type BlogPayload } from "@/lib/validations/blog";
import {
  createBlogPost,
  deleteBlogPost,
  getAdminBlogPost,
  readBlogPage,
  readBlogPost,
  toggleBlogPost,
  updateBlogPost,
} from "@/services/blog";
import { hasDatabase } from "../helpers/db";

// Blog on real rows ("zz-test-blog-" slugs, removed afterwards): drafts stay hidden, slugs stay
// unique, Hindi falls back to English, featured posts lead the list, and the form's rules hold.

vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});

const PREFIX = "zz-test-blog-";
const run = Math.random().toString(36).slice(2, 7);
const prisma = getPrisma();

function input(overrides: Partial<BlogPayload> = {}) {
  return blogInputSchema.parse({
    type: "STORY",
    titleEn: "Test post",
    slug: `${PREFIX}${run}-${Math.random().toString(36).slice(2, 6)}`,
    bodyEn: "First paragraph.\n\nSecond paragraph.",
    publishedAt: "2099-01-01",
    images: [{ url: "/placeholders/painting-red.webp" }],
    ...overrides,
  });
}

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : String(error);
  }
}

describe("blog form rules", () => {
  it("needs a photo or a video to publish, and a real YouTube link for videos", () => {
    const base = {
      type: "STORY",
      titleEn: "Post",
      publishedAt: "2026-01-01",
    } satisfies BlogPayload;
    expect(blogInputSchema.safeParse({ ...base, images: [] }).success).toBe(false);
    expect(blogInputSchema.safeParse({ ...base, isPublished: false }).success).toBe(true);
    expect(
      blogInputSchema.safeParse({
        ...base,
        videoUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
      }).success,
    ).toBe(true);
    expect(
      blogInputSchema.safeParse({ ...base, type: "VIDEO", videoUrl: "https://vimeo.com/1" })
        .success,
    ).toBe(false);
  });
});

describe.skipIf(!hasDatabase)("blog", () => {
  afterAll(async () => {
    await prisma.blogPost.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  });

  it("hides drafts from visitors and keeps slugs unique", async () => {
    const draft = await createBlogPost(input({ isPublished: false, titleEn: "Hidden draft" }));
    expect(await readBlogPost(draft.slug, "en")).toBeNull();
    expect(await codeOf(createBlogPost(input({ slug: draft.slug })))).toBe("CONFLICT");

    await toggleBlogPost(draft.id, { isPublished: true });
    const post = await readBlogPost(draft.slug, "en");
    expect(post?.paragraphs).toEqual(["First paragraph.", "Second paragraph."]);
    expect(post?.cover).toBe("/placeholders/painting-red.webp");
  });

  it("falls back to English on Hindi pages and says so", async () => {
    const created = await createBlogPost(input({ titleHi: "हिंदी शीर्षक" }));
    const hindi = await readBlogPost(created.slug, "hi");
    expect(hindi?.title).toBe("हिंदी शीर्षक");
    expect(hindi?.englishOnly).toBe(true);
    expect(hindi?.paragraphs[0]).toBe("First paragraph.");
  });

  it("uses the video thumbnail as cover and refuses publishing an empty post", async () => {
    const video = await createBlogPost(
      input({
        type: "VIDEO",
        images: [],
        videoUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
      }),
    );
    const post = await readBlogPost(video.slug, "en");
    expect(post?.videoId).toBe("aqz-KE-bpKQ");
    expect(post?.cover).toContain("aqz-KE-bpKQ");

    const empty = await createBlogPost(input({ images: [], isPublished: false }));
    expect(await codeOf(toggleBlogPost(empty.id, { isPublished: true }))).toBe("CONFLICT");
  });

  it("puts the newest featured post on top, filters by type, and edits safely", async () => {
    const featured = await createBlogPost(
      input({ isFeatured: true, publishedAt: "2099-12-31", type: "PHOTOS" }),
    );
    const page = await readBlogPage(null, 1, "en");
    expect(page.featured?.slug).toBe(featured.slug);
    expect(page.items.some((item) => item.slug === featured.slug)).toBe(false);
    expect(page.counts.photos).toBeGreaterThanOrEqual(1);
    const photos = await readBlogPage("photos", 1, "en");
    expect(photos.featured).toBeNull();
    expect(photos.items.every((item) => item.type === "PHOTOS")).toBe(true);

    const saved = await getAdminBlogPost(featured.id);
    await updateBlogPost(featured.id, input({ slug: saved.slug, titleEn: "Renamed" }));
    // A second save with the old updatedAt is someone else's stale form.
    expect(
      await codeOf(
        updateBlogPost(
          featured.id,
          input({ slug: saved.slug, expectedUpdatedAt: saved.updatedAt }),
        ),
      ),
    ).toBe("CONFLICT");

    await deleteBlogPost(featured.id);
    expect(await prisma.blogImage.count({ where: { postId: featured.id } })).toBe(0);
  });
});
