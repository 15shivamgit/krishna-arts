import { Prisma, type Role } from "@/generated/prisma/client";
import { runTransaction } from "@/lib/db-transaction";
import { avatarPublicId, destroyImage, isAvatarUrl } from "@/lib/cloudinary";
import { sendEmail, templateContext } from "@/lib/email";
import { passwordChangedEmail, passwordResetEmail, welcomeEmail } from "@/lib/email/templates";
import { AppError } from "@/lib/errors";
import { hashPassword, isWeakPassword, verifyPassword } from "@/lib/password";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { generateToken, hashToken } from "@/lib/security";
import type { ChangePasswordInput } from "@/lib/validations/auth";

// Authentication rules (docs/specs/02-architecture.md, Security). Routes stay thin and call these.
// Field errors carry i18n keys ("validation.*") so forms can show them in English or Hindi.

export const RESET_TOKEN_TTL_MINUTES = 30;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordChangedAt: Date | null;
}

const authUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  passwordChangedAt: true,
} as const;

type Locale = "en" | "hi";
const localePath = (locale: Locale | undefined, path: string) =>
  `${locale === "hi" ? "/hi" : ""}${path}`;

function weakPasswordError(field: string): AppError {
  return new AppError("VALIDATION_ERROR", "Please choose a stronger password.", {
    fields: { [field]: "validation.passwordWeak" },
  });
}

function duplicateEmailError(): AppError {
  return new AppError("CONFLICT", "An account with this email already exists.", {
    fields: { email: "validation.emailTaken" },
  });
}

// ---------------------------------------------------------------- register

export async function registerUser(
  input: { name: string; email: string; phone: string; password: string },
  ip: string,
  locale?: Locale,
): Promise<AuthUser> {
  await enforceRateLimit(ip, RATE_LIMITS.auth);
  if (isWeakPassword(input.password, { email: input.email, name: input.name })) {
    throw weakPasswordError("password");
  }

  const prisma = getPrisma();
  if (await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw duplicateEmailError();
  }

  let user: AuthUser;
  try {
    user = await prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        phone: input.phone,
        role: "CUSTOMER",
        passwordHash: await hashPassword(input.password),
      },
      select: authUserSelect,
    });
  } catch (error) {
    // Two simultaneous registrations for the same email: the unique index decides.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw duplicateEmailError();
    }
    throw error;
  }

  const ctx = templateContext();
  await sendEmail(
    welcomeEmail(ctx, {
      to: user.email,
      name: user.name,
      shopUrl: `${ctx.siteUrl}${localePath(locale, "/shop")}`,
    }),
  );
  return user;
}

// ---------------------------------------------------------------- login

/**
 * Verifies email + password. Returns null for every failure (unknown email, wrong password,
 * deactivated account) so the login form shows one generic message. Throws RATE_LIMITED when the
 * IP or the email has too many attempts.
 */
export async function authenticateCredentials(
  email: string,
  password: string,
  ip: string,
): Promise<AuthUser | null> {
  await enforceRateLimit(ip, RATE_LIMITS.auth);
  await enforceRateLimit(`email:${email}`, RATE_LIMITS.auth);

  const user = await getPrisma().user.findUnique({
    where: { email },
    select: { ...authUserSelect, passwordHash: true, isActive: true },
  });
  // Always verify (against a dummy hash when there is no user) so timing does not reveal accounts.
  const passwordOk = await verifyPassword(user?.passwordHash, password);
  if (!user || !passwordOk || !user.isActive) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    passwordChangedAt: user.passwordChangedAt,
  };
}

// ---------------------------------------------------------------- forgot / reset

export interface PendingEmail {
  send: () => Promise<unknown>;
}

/**
 * Creates a single-use reset token for an existing, active account. The route always answers with
 * the same message; the returned `send` (null when nothing matched) runs after the response so
 * response time does not reveal whether the email exists.
 */
export async function requestPasswordReset(
  email: string,
  ip: string,
  locale?: Locale,
): Promise<PendingEmail | null> {
  await enforceRateLimit(ip, RATE_LIMITS.forgotPassword);
  await enforceRateLimit(`email:${email}`, RATE_LIMITS.forgotPassword);

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, isActive: true },
  });
  if (!user || !user.isActive) return null;

  const token = generateToken();
  await prisma.$transaction([
    // Only the newest link works.
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000),
      },
    }),
  ]);

  const ctx = templateContext();
  const resetUrl = `${ctx.siteUrl}${localePath(locale, "/reset-password")}?token=${encodeURIComponent(token)}`;
  return {
    send: () =>
      sendEmail(
        passwordResetEmail(ctx, {
          to: user.email,
          name: user.name,
          resetUrl,
          expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
        }),
      ),
  };
}

/** True when the token exists, is unused and not expired (to show a friendly page early). */
export async function isResetTokenValid(token: string): Promise<boolean> {
  const row = await getPrisma().passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { usedAt: true, expiresAt: true, user: { select: { isActive: true } } },
  });
  return Boolean(row && !row.usedAt && row.expiresAt > new Date() && row.user.isActive);
}

export async function resetPassword(token: string, newPassword: string, ip: string): Promise<void> {
  await enforceRateLimit(ip, RATE_LIMITS.auth);

  const tokenHash = hashToken(token);
  const outcome = await runTransaction(async (tx) => {
    const row = await tx.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        usedAt: true,
        expiresAt: true,
        user: { select: { email: true, name: true, isActive: true } },
      },
    });
    if (!row || row.usedAt || row.expiresAt <= new Date() || !row.user.isActive)
      return { ok: false as const };
    if (isWeakPassword(newPassword, { email: row.user.email, name: row.user.name })) {
      return { ok: false as const, weak: true };
    }
    // Single use: only the request that flips usedAt from NULL wins, even under a race.
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (consumed.count !== 1) return { ok: false as const };

    await tx.user.update({
      where: { id: row.userId },
      data: { passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date() },
    });
    await tx.passwordResetToken.updateMany({
      where: { userId: row.userId, usedAt: null },
      data: { usedAt: new Date() },
    });
    return { ok: true as const, email: row.user.email, name: row.user.name };
  });

  if (!outcome.ok) {
    if ("weak" in outcome && outcome.weak) throw weakPasswordError("password");
    throw new AppError("BAD_REQUEST", "This reset link is invalid or has expired.", {
      fields: { token: "validation.resetLinkInvalid" },
    });
  }
  await sendEmail(
    passwordChangedEmail(templateContext(), { to: outcome.email, name: outcome.name }),
  );
}

// ---------------------------------------------------------------- account

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
): Promise<{ passwordChangedAt: Date }> {
  await enforceRateLimit(`change-password:${userId}`, RATE_LIMITS.auth);

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, passwordHash: true, isActive: true },
  });
  if (!user || !user.isActive) throw new AppError("UNAUTHENTICATED", "Please log in again.");

  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
    throw new AppError("VALIDATION_ERROR", "Please check the highlighted fields.", {
      fields: { currentPassword: "validation.currentPasswordWrong" },
    });
  }
  if (input.currentPassword === input.newPassword) {
    throw new AppError("VALIDATION_ERROR", "Please check the highlighted fields.", {
      fields: { newPassword: "validation.passwordSame" },
    });
  }
  if (isWeakPassword(input.newPassword, { email: user.email, name: user.name })) {
    throw weakPasswordError("newPassword");
  }

  const passwordChangedAt = new Date();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(input.newPassword), passwordChangedAt },
    }),
    prisma.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: passwordChangedAt },
    }),
  ]);
  await sendEmail(passwordChangedEmail(templateContext(), { to: user.email, name: user.name }));
  return { passwordChangedAt };
}

export async function getProfile(userId: string) {
  return getPrisma().user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
      role: true,
      createdAt: true,
    },
  });
}

/**
 * Sets (or with null removes) the profile photo shown in the header. Only photos uploaded to our
 * avatars folder are accepted; the previous photo is deleted from Cloudinary.
 */
export async function setProfilePhoto(userId: string, image: string | null): Promise<void> {
  if (image !== null && !isAvatarUrl(image)) {
    throw new AppError("VALIDATION_ERROR", "Upload the photo again.", {
      fields: { image: "account.photoFailed" },
    });
  }
  const before = await getPrisma().user.findUnique({
    where: { id: userId },
    select: { image: true },
  });
  await getPrisma().user.update({ where: { id: userId }, data: { image } });
  const old = before?.image && before.image !== image ? avatarPublicId(before.image) : null;
  if (old) await destroyImage(old);
}

export async function updateProfile(userId: string, input: { name: string; phone: string }) {
  return getPrisma().user.update({
    where: { id: userId },
    data: { name: input.name, phone: input.phone },
    select: { id: true, name: true, email: true, phone: true },
  });
}
