import { z } from "zod";
import { emailSchema, nameSchema, passwordSchema, phoneSchema } from "./common";

// Write endpoints reject unknown keys (strictObject). Messages are i18n keys (common.ts).

export const registerSchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  // No strength rules at login: older passwords must keep working.
  password: z.string().min(1, "validation.passwordRequired").max(72, "validation.passwordMax"),
});

export const forgotPasswordSchema = z.strictObject({
  email: emailSchema,
  locale: z.enum(["en", "hi"]).optional(),
});

export const resetPasswordSchema = z.strictObject({
  token: z.string().min(20, "validation.resetLinkInvalid").max(200),
  password: passwordSchema,
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1, "validation.passwordRequired").max(72),
  newPassword: passwordSchema,
});

export const profileSchema = z.strictObject({
  name: nameSchema,
  phone: phoneSchema,
});

export type RegisterInput = z.input<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ProfileInput = z.input<typeof profileSchema>;
