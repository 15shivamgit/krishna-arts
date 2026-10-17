import { z } from "zod";

// Shared primitives used by forms and API routes alike. Error messages are next-intl keys
// ("validation.*", in src/i18n/messages) so the same schema gives English or Hindi errors;
// forms translate them with useErrorText().

// Any rule without its own message (wrong type, missing field) reports a translatable key too,
// instead of Zod's English default.
z.config({ customError: () => "validation.invalid" });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(191, "validation.tooLong")
  .pipe(z.email("validation.emailInvalid"));

export const passwordSchema = z
  .string()
  .min(8, "validation.passwordMin")
  .max(72, "validation.passwordMax")
  .regex(/[A-Za-z]/, "validation.passwordLetter")
  .regex(/\d/, "validation.passwordNumber");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "validation.nameMin")
  .max(80, "validation.nameMax");

/**
 * Phone with country code. Indian mobiles may be typed without it (10 digits, or with 0 / 91) and
 * are stored as "+91XXXXXXXXXX"; other countries need a leading "+" and 8-15 digits.
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s\-().]/g, "");
  const indian = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(compact);
  if (indian) return `+91${indian[1]}`;
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact;
  return null;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "validation.phoneInvalid" });
      return z.NEVER;
    }
    return normalized;
  });
