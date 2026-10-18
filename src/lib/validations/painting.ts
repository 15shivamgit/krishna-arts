import { z } from "zod";
import { cursorQuerySchema } from "@/lib/pagination";
import { MAX_TAG_LENGTH, MAX_TAGS, normalizeTag, TAG_PATTERN } from "@/lib/tags";
import {
  booleanQuery,
  idSchema,
  imageUrlSchema,
  optionalDateTime,
  optionalText,
  requiredText,
  slugSchema,
} from "@/lib/validations/admin";

// Painting form and API (06-admin-module.md, module 4). Money is integer paise here; the form
// converts rupees with toPaise() before sending. Stock changes always write a StockMovement.

export const MAX_PAINTING_IMAGES = 10;
export const MATERIAL_SUGGESTIONS = [
  "Gold foil on canvas",
  "Gold foil on board",
  "Gold foil and stones on wooden board",
] as const;

const centimetres = (label: string) =>
  z
    .number(`Enter the ${label} in cm.`)
    .min(1, `The ${label} must be at least 1 cm.`)
    .max(999.9, `The ${label} must be under 1000 cm.`)
    .transform((value) => Math.round(value * 10) / 10);

export const paintingImageSchema = z.strictObject({
  url: imageUrlSchema,
  publicId: z
    .string()
    .trim()
    .max(255)
    .nullish()
    .transform((value) => value || null),
  alt: optionalText(200),
});

export const paintingInputSchema = z
  .strictObject({
    titleEn: requiredText("the English title", 200, 2),
    titleHi: optionalText(200),
    // Empty = generate from the English title.
    slug: slugSchema.optional().default(""),
    categoryId: z.string("Choose a category.").trim().min(1, "Choose a category.").max(40),
    isPublished: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    price: z
      .number("Enter a price.")
      .int("Enter a price.")
      .min(100, "The price must be at least ₹1.")
      .max(100_000_000, "The price must be under ₹10,00,000."),
    /** Offer (owner request 2026-10-18): a lower price, optionally between two dates. */
    offerPrice: z
      .number("Enter the offer price.")
      .int("Enter the offer price.")
      .min(100, "The offer price must be at least ₹1.")
      .nullish()
      .transform((value) => value ?? null),
    offerStartsAt: optionalDateTime,
    offerEndsAt: optionalDateTime,
    stock: z
      .number("Enter the stock.")
      .int("Stock is a whole number.")
      .min(0, "Stock cannot be negative.")
      .max(999, "Stock must be under 1000."),
    widthCm: centimetres("width"),
    heightCm: centimetres("height"),
    sizeNote: optionalText(120),
    material: requiredText("the material", 120, 2),
    isFramed: z.boolean().default(false),
    weightGrams: z
      .number()
      .int("Weight is a whole number of grams.")
      .min(1, "Weight must be at least 1 g.")
      .max(100_000, "Weight must be under 100 kg.")
      .nullish()
      .transform((value) => value ?? null),
    dispatchDays: z
      .number("Enter the dispatch days.")
      .int("Dispatch days is a whole number.")
      .min(0, "Dispatch days cannot be negative.")
      .max(120, "Dispatch days must be 120 or less."),
    descriptionEn: optionalText(5000),
    descriptionHi: optionalText(5000),
    /** Hashtags without "#" (lib/tags.ts); the form sends them already split. */
    tags: z
      .array(
        z
          .string()
          .transform(normalizeTag)
          .pipe(
            z
              .string()
              .regex(TAG_PATTERN, "Use letters and numbers in hashtags, e.g. #diwali.")
              .max(MAX_TAG_LENGTH),
          ),
      )
      .max(MAX_TAGS, `Add at most ${MAX_TAGS} hashtags.`)
      .default([])
      .transform((tags) => [...new Set(tags)]),
    images: z
      .array(paintingImageSchema)
      .max(MAX_PAINTING_IMAGES, `Add at most ${MAX_PAINTING_IMAGES} images.`)
      .default([]),
    metaTitle: optionalText(70),
    metaDescription: optionalText(160),
    /** updatedAt the form was loaded with; a newer value in the database means someone else saved. */
    expectedUpdatedAt: z.string().max(40).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.isPublished && value.images.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["images"],
        message: "Add at least one image before publishing, or untick Published.",
      });
    }
    if (value.offerPrice !== null && value.offerPrice >= value.price) {
      ctx.addIssue({
        code: "custom",
        path: ["offerPrice"],
        message: "The offer price must be lower than the price.",
      });
    }
    if (value.offerPrice === null && (value.offerStartsAt || value.offerEndsAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["offerPrice"],
        message: "Enter the offer price, or clear the offer dates.",
      });
    }
    if (value.offerStartsAt && value.offerEndsAt && value.offerEndsAt <= value.offerStartsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["offerEndsAt"],
        message: "The offer must end after it starts.",
      });
    }
    const urls = value.images.map((image) => image.url);
    if (new Set(urls).size !== urls.length) {
      ctx.addIssue({ code: "custom", path: ["images"], message: "The same image is added twice." });
    }
  });

export type PaintingInput = z.output<typeof paintingInputSchema>;
export type PaintingPayload = z.input<typeof paintingInputSchema>;

/** Quick toggles in the list (published, featured) without sending the whole form. */
export const paintingToggleSchema = z
  .strictObject({ isPublished: z.boolean().optional(), isFeatured: z.boolean().optional() })
  .refine((value) => value.isPublished !== undefined || value.isFeatured !== undefined, {
    message: "Nothing to change.",
  });

export const paintingStockSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("sold"),
    note: requiredText("where or to whom it was sold", 255, 2),
  }),
  z.strictObject({
    action: z.literal("adjust"),
    stock: z.number().int().min(0, "Stock cannot be negative.").max(999),
    note: optionalText(255),
  }),
]);

export const adminPaintingQuerySchema = cursorQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  category: idSchema.optional(),
  stock: z.enum(["available", "sold"]).optional(),
  published: booleanQuery,
  featured: booleanQuery,
});

export type AdminPaintingQuery = z.output<typeof adminPaintingQuerySchema>;
