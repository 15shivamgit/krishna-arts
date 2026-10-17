import { z } from "zod";
import { emailSchema } from "@/lib/validations/common";

// Footer newsletter form. Messages are translation keys like the other storefront forms.
export const newsletterSchema = z.strictObject({
  email: emailSchema,
  /** Hidden field real visitors leave empty; bots fill it. */
  website: z.string().max(200).optional(),
});
