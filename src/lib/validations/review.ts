import { z } from "zod";
import { cursorQuerySchema } from "@/lib/pagination";

// Painting reviews (owner request 2026-10-18): a buyer writes 1-5 stars, a few words and an
// optional photo; the owners approve it before it shows. Customer messages are translation keys
// like the other storefront forms; the admin side is English.

export const REVIEW_MIN = 10;
export const REVIEW_MAX = 1500;

export const reviewInputSchema = z.strictObject({
  orderItemId: z.string().trim().min(1, "validation.invalid").max(40, "validation.invalid"),
  rating: z
    .number("validation.ratingRequired")
    .int("validation.ratingRequired")
    .min(1, "validation.ratingRequired")
    .max(5, "validation.ratingRequired"),
  body: z
    .string()
    .trim()
    .min(REVIEW_MIN, "validation.reviewMin")
    .max(REVIEW_MAX, "validation.tooLong"),
  photoUrl: z
    .string()
    .trim()
    .url("validation.imagesUpload")
    .max(500, "validation.imagesUpload")
    .nullish()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
});

export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const reviewQuerySchema = cursorQuerySchema.extend({
  status: z.enum(REVIEW_STATUSES).default("PENDING"),
});

export const reviewStatusSchema = z.strictObject({
  status: z.enum(["APPROVED", "REJECTED"]),
});

export type ReviewInput = z.output<typeof reviewInputSchema>;
export type ReviewFormValues = z.input<typeof reviewInputSchema>;
