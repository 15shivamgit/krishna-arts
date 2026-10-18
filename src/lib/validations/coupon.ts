import { z } from "zod";
import { normalizeCouponCode } from "@/lib/coupons";
import { optionalDateTime, optionalText } from "@/lib/validations/admin";

// Admin > Coupons (owner request 2026-10-18). Money is paise; the form converts rupees first.
// PERCENT value is a whole percent (1-90), FLAT value is paise.

const paise = (label: string) =>
  z
    .number(`Enter ${label}.`)
    .int(`Enter ${label}.`)
    .min(100, `${label[0]!.toUpperCase()}${label.slice(1)} must be at least ₹1.`)
    .max(100_000_000, `${label[0]!.toUpperCase()}${label.slice(1)} must be under ₹10,00,000.`)
    .nullish()
    .transform((value) => value ?? null);

const count = (label: string) =>
  z
    .number(`Enter ${label}.`)
    .int(`${label[0]!.toUpperCase()}${label.slice(1)} is a whole number.`)
    .min(1, `${label[0]!.toUpperCase()}${label.slice(1)} must be at least 1.`)
    .max(1_000_000)
    .nullish()
    .transform((value) => value ?? null);

export const couponInputSchema = z
  .strictObject({
    code: z
      .string("Enter the code.")
      .transform(normalizeCouponCode)
      .pipe(
        z
          .string()
          .regex(/^[A-Z0-9-]{3,30}$/, "Use 3 to 30 letters, numbers or dashes, e.g. DIWALI10."),
      ),
    note: optionalText(200),
    kind: z.enum(["PERCENT", "FLAT"], "Choose percent or rupees off."),
    value: z.number("Enter the discount.").int("Enter the discount.").min(1, "Enter the discount."),
    maxDiscount: paise("the maximum discount"),
    minOrder: paise("the minimum order"),
    startsAt: optionalDateTime,
    endsAt: optionalDateTime,
    firstOrderOnly: z.boolean().default(false),
    usageLimit: count("the number of uses"),
    perCustomerLimit: count("the uses per customer"),
    isActive: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "PERCENT" && value.value > 90) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Use at most 90%." });
    }
    if (value.kind === "FLAT" && value.value < 100) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Use at least ₹1." });
    }
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "The end must be after the start.",
      });
    }
  })
  // A cap only makes sense on a percentage.
  .transform((value) => (value.kind === "FLAT" ? { ...value, maxDiscount: null } : value));

export type CouponInput = z.output<typeof couponInputSchema>;
