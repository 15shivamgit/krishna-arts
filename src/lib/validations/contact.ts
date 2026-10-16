import { z } from "zod";
import { emailSchema, nameSchema, normalizePhone } from "@/lib/validations/common";

// Contact form (07-pages.md, Contact). Messages are translation keys like the other storefront forms.

const optionalPhone = z
  .string()
  .trim()
  .max(20, "validation.phoneInvalid")
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "validation.phoneInvalid" });
      return z.NEVER;
    }
    return phone;
  });

export const contactSchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  phone: optionalPhone,
  message: z.string().trim().min(10, "validation.messageMin").max(2000, "validation.tooLong"),
  /** Hidden field real visitors leave empty; bots fill it. */
  website: z.string().max(200).optional(),
});

export type ContactInput = z.output<typeof contactSchema>;
export type ContactFormValues = z.input<typeof contactSchema>;
