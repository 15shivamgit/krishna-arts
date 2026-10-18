import { z } from "zod";
import { cursorQuerySchema } from "@/lib/pagination";
import {
  imageUrlSchema,
  optionalDate,
  optionalDateTime,
  optionalImageUrl,
  optionalLink,
  optionalText,
  requiredText,
  slugSchema,
} from "@/lib/validations/admin";
import { youtubeId } from "@/lib/youtube";

// Categories, banners, media items, testimonials and messages (06-admin-module.md, modules 5-8, 10).

export const MAX_ACTIVE_BANNERS = 3;

export const categoryInputSchema = z.strictObject({
  nameEn: requiredText("the English name", 100, 2),
  nameHi: optionalText(100),
  slug: slugSchema.optional().default(""),
  imageUrl: optionalImageUrl,
  /** The parent category for a sub-category (one level only); empty = a main category. */
  parentId: z
    .string()
    .trim()
    .max(40)
    .nullish()
    .transform((value) => value || null),
  isActive: z.boolean().default(true),
});

export const bannerInputSchema = z
  .strictObject({
    imageUrl: z
      .string("Add the banner image.")
      .trim()
      .min(1, "Add the banner image.")
      .pipe(imageUrlSchema),
    mobileImageUrl: optionalImageUrl,
    // Owner request 2026-10-18: a banner can be just a picture; every text is optional.
    titleEn: optionalText(120),
    titleHi: optionalText(120),
    subtitleEn: optionalText(200),
    subtitleHi: optionalText(200),
    ctaLabelEn: optionalText(40),
    ctaLabelHi: optionalText(40),
    ctaHref: optionalLink,
    isActive: z.boolean().default(true),
    startsAt: optionalDateTime,
    endsAt: optionalDateTime,
  })
  .superRefine((value, ctx) => {
    if (value.ctaLabelEn && !value.ctaHref) {
      ctx.addIssue({ code: "custom", path: ["ctaHref"], message: "Add where the button goes." });
    }
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "The end must be after the start.",
      });
    }
  });

export const MEDIA_TYPES = ["NEWS", "MELA", "VISIT"] as const;

export const mediaInputSchema = z
  .strictObject({
    type: z.enum(MEDIA_TYPES, "Choose a type."),
    titleEn: requiredText("the English title", 200, 2),
    titleHi: optionalText(200),
    url: optionalLink,
    imageUrl: optionalImageUrl,
    date: optionalDate,
    isPublished: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (!value.imageUrl && !youtubeId(value.url)) {
      ctx.addIssue({
        code: "custom",
        path: ["imageUrl"],
        message: "Add a photo, or a YouTube link (its thumbnail is used).",
      });
    }
  });

export const testimonialInputSchema = z.strictObject({
  name: requiredText("the name", 100, 2),
  city: optionalText(100),
  quoteEn: requiredText("what they said (English)", 1000, 5),
  quoteHi: optionalText(1000),
  photoUrl: optionalImageUrl,
  /** The painting on the buyer's wall, shown large on the home page. */
  homePhotoUrl: optionalImageUrl,
  rating: z
    .number()
    .int("Choose 1 to 5 stars.")
    .min(1, "Choose 1 to 5 stars.")
    .max(5, "Choose 1 to 5 stars.")
    .nullish()
    .transform((value) => value ?? null),
  isPublished: z.boolean().default(true),
});

/** Every content type can be published/activated from the list without opening the form. */
export const publishToggleSchema = z.strictObject({ enabled: z.boolean() });

export const messageQuerySchema = cursorQuerySchema.extend({
  filter: z.enum(["all", "unread"]).default("all"),
});

export const messageUpdateSchema = z.strictObject({ isRead: z.boolean() });

export type CategoryInput = z.output<typeof categoryInputSchema>;
export type BannerInput = z.output<typeof bannerInputSchema>;
export type MediaInput = z.output<typeof mediaInputSchema>;
export type TestimonialInput = z.output<typeof testimonialInputSchema>;
