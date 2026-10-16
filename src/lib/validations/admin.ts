import { z } from "zod";
import { isValidSlug } from "@/lib/slug";
import "@/lib/validations/common";

// Building blocks for admin request bodies. The admin panel is English only, so messages here are
// plain English sentences (the storefront schemas use translation keys instead).

/** Trimmed text; "" / null / missing all mean "not given" and become null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .nullish()
    .transform((value) => (value ? value : null));

export const requiredText = (label: string, max: number, min = 1) =>
  z
    .string(`Enter ${label}.`)
    .trim()
    .min(1, `Enter ${label}.`)
    .min(min, `Enter at least ${min} characters.`)
    .max(max, `Use at most ${max} characters.`);

/** Images and links shown on the site: a full https:// link or a site path such as /brand/x.webp. */
export const imageUrlSchema = z
  .string()
  .trim()
  .max(500, "This link is too long.")
  .refine((value) => /^https:\/\/\S+$/i.test(value) || /^\/[\w\-./]+$/.test(value), {
    message: "Use a full https:// link or a site path starting with /",
  });

export const optionalImageUrl = z
  .union([z.literal(""), imageUrlSchema])
  .nullish()
  .transform((value) => (value ? value : null));

/** Where a banner button points: a site path (/shop) or a full https:// link. */
export const linkSchema = z
  .string()
  .trim()
  .max(300, "This link is too long.")
  .refine((value) => /^\/[\w\-./?=&#%]*$/.test(value) || /^https:\/\/\S+$/i.test(value), {
    message: "Use a site path like /shop or a full https:// link",
  });

export const optionalLink = z
  .union([z.literal(""), linkSchema])
  .nullish()
  .transform((value) => (value ? value : null));

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(160, "Use at most 160 characters.")
  .refine((value) => value === "" || isValidSlug(value), {
    message: "Use lowercase letters, numbers and hyphens only, e.g. radha-krishna-gold",
  });

/** "2026-10-16" (date inputs) -> Date at UTC midnight; "" / null -> null. */
export const optionalDate = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.")])
  .nullish()
  .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null));

/** Banner start/end: "2026-10-16T09:30" (datetime-local, India time) or a full ISO string. */
export const optionalDateTime = z
  .union([z.literal(""), z.string().max(40)])
  .nullish()
  .transform((value, ctx) => {
    if (!value) return null;
    const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00+05:30` : value;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({ code: "custom", message: "Choose a date and time." });
      return z.NEVER;
    }
    return date;
  });

export const idSchema = z.string().trim().min(1).max(40);

export const reorderSchema = z.strictObject({
  ids: z.array(idSchema).min(1).max(200),
});

export const booleanQuery = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "true"));
