import { z } from "zod";

// Customer side of custom paintings (01-requirements.md, Custom order; 08-api.md). Messages are
// translation keys like the other storefront forms; money is paise.

export const MAX_REFERENCE_IMAGES = 3;
/** Budgets above ₹10,00,000 are typing mistakes (same cap as admin quotes). */
const MAX_BUDGET = 100_000_000;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "validation.tooLong")
    .nullish()
    .transform((value) => (value ? value : null));

const optionalBudget = z
  .number("validation.budgetInvalid")
  .int("validation.budgetInvalid")
  .min(100, "validation.budgetInvalid")
  .max(MAX_BUDGET, "validation.budgetInvalid")
  .nullish()
  .transform((value) => value ?? null);

/** Today's date in India as YYYY-MM-DD (the shop works in IST). */
export function todayInIndia(now = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export const customRequestSchema = z
  .strictObject({
    description: z.string().trim().min(20, "validation.ideaMin").max(3000, "validation.tooLong"),
    size: optionalText(100),
    colors: optionalText(200),
    budgetMin: optionalBudget,
    budgetMax: optionalBudget,
    neededBy: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "validation.dateInvalid")
      .nullish()
      .or(z.literal(""))
      .transform((value) => (value ? value : null)),
    images: z
      .array(z.string().trim().url().max(500))
      .max(MAX_REFERENCE_IMAGES, "validation.imagesMax")
      .default([]),
  })
  .superRefine((input, ctx) => {
    if (input.budgetMin && input.budgetMax && input.budgetMin > input.budgetMax) {
      ctx.addIssue({ code: "custom", path: ["budgetMax"], message: "validation.budgetOrder" });
    }
    if (input.neededBy && input.neededBy <= todayInIndia()) {
      ctx.addIssue({ code: "custom", path: ["neededBy"], message: "validation.dateFuture" });
    }
  });

export type CustomRequestInput = z.output<typeof customRequestSchema>;
export type CustomRequestFormValues = z.input<typeof customRequestSchema>;

/** Accept (with the delivery address) or decline (optional reason) a quote. */
export const respondSchema = z.discriminatedUnion("accept", [
  z.strictObject({ accept: z.literal(true), addressId: z.string().trim().min(1).max(40) }),
  z.strictObject({
    accept: z.literal(false),
    reason: z.string().trim().max(500).optional(),
  }),
]);

/** The amount the customer saw on the button; a different amount means the quote changed. */
export const customPaySchema = z.strictObject({
  expectedAmount: z.number().int().min(1),
});

export const requestNumberParam = z
  .string()
  .trim()
  .regex(/^KAC-\d{4}-\d{4,}$/);
