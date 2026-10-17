import { z } from "zod";
import { cursorQuerySchema } from "@/lib/pagination";
import {
  booleanQuery,
  imageUrlSchema,
  optionalLink,
  optionalText,
  requiredText,
  slugSchema,
} from "@/lib/validations/admin";
import { youtubeId } from "@/lib/youtube";

// Blog posts (07-pages.md, Blog; 06-admin-module.md, Blog): stories, photo galleries, videos and
// newspaper features. Plain text with blank lines between paragraphs, English + optional Hindi.

export const BLOG_TYPES = ["STORY", "PHOTOS", "VIDEO", "NEWSPAPER"] as const;
export type BlogType = (typeof BLOG_TYPES)[number];
export const MAX_BLOG_IMAGES = 20;

export const blogImageSchema = z.strictObject({
  url: imageUrlSchema,
  publicId: z
    .string()
    .trim()
    .max(255)
    .nullish()
    .transform((value) => value || null),
  alt: optionalText(200),
});

export const blogInputSchema = z
  .strictObject({
    type: z.enum(BLOG_TYPES, "Choose a type."),
    titleEn: requiredText("the English title", 200, 2),
    titleHi: optionalText(200),
    // Empty = generate from the English title.
    slug: slugSchema.optional().default(""),
    excerptEn: optionalText(300),
    excerptHi: optionalText(300),
    bodyEn: optionalText(20_000),
    bodyHi: optionalText(20_000),
    videoUrl: optionalLink,
    sourceName: optionalText(120),
    sourceUrl: optionalLink,
    publishedAt: z
      .string("Choose the date.")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date.")
      .transform((value) => new Date(`${value}T00:00:00.000Z`)),
    isPublished: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    images: z
      .array(blogImageSchema)
      .max(MAX_BLOG_IMAGES, `Add at most ${MAX_BLOG_IMAGES} photos.`)
      .default([]),
    metaTitle: optionalText(70),
    metaDescription: optionalText(160),
    /** updatedAt the form was loaded with; a newer value in the database means someone else saved. */
    expectedUpdatedAt: z.string().max(40).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.videoUrl && !youtubeId(value.videoUrl)) {
      ctx.addIssue({
        code: "custom",
        path: ["videoUrl"],
        message: "Paste a YouTube link, e.g. https://www.youtube.com/watch?v=...",
      });
    }
    if (value.type === "VIDEO" && !value.videoUrl) {
      ctx.addIssue({ code: "custom", path: ["videoUrl"], message: "Add the YouTube link." });
    }
    if (value.isPublished && value.images.length === 0 && !value.videoUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["images"],
        message:
          "Add at least one photo (or a YouTube link) before publishing, or untick Published.",
      });
    }
    if (value.sourceUrl && value.sourceUrl.startsWith("/")) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceUrl"],
        message: "Use the full https:// link of the newspaper or channel page.",
      });
    }
    const urls = value.images.map((image) => image.url);
    if (new Set(urls).size !== urls.length) {
      ctx.addIssue({ code: "custom", path: ["images"], message: "The same photo is added twice." });
    }
  });

export type BlogInput = z.output<typeof blogInputSchema>;
export type BlogPayload = z.input<typeof blogInputSchema>;

export const blogToggleSchema = z
  .strictObject({ isPublished: z.boolean().optional(), isFeatured: z.boolean().optional() })
  .refine((value) => value.isPublished !== undefined || value.isFeatured !== undefined, {
    message: "Nothing to change.",
  });

export const adminBlogQuerySchema = cursorQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  type: z.enum(BLOG_TYPES).optional(),
  published: booleanQuery,
});

export type AdminBlogQuery = z.output<typeof adminBlogQuerySchema>;

/** Storefront list: /blog?type=photos&page=2 (lowercase type in the address). */
export const BLOG_FILTERS = ["story", "photos", "video", "newspaper"] as const;
export type BlogFilter = (typeof BLOG_FILTERS)[number];
export const BLOG_PAGE_SIZE = 12;
