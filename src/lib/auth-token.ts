import type { Role } from "@/generated/prisma/client";
import {
  isSessionRevoked,
  needsPasswordRecheck,
  type SessionValidityClaims,
} from "@/lib/session-validity";

// Pure token logic for the NextAuth `jwt` callback, kept separate so it can be unit tested without
// NextAuth or a database. The callback supplies `loadUser` to read the current user row.

/** Admin sessions end 12 hours after login regardless of activity (docs/specs/02-architecture.md). */
export const ADMIN_SESSION_MAX_MS = 12 * 60 * 60 * 1000;

export interface AuthClaims extends SessionValidityClaims {
  id: string;
  role: Role;
  name: string | null;
  /** Epoch ms of the original login (absolute admin expiry). */
  loginAt: number;
  /** Set when the session must be treated as signed out. */
  invalid?: boolean;
}

export interface CurrentUserRow {
  name: string | null;
  role: Role;
  isActive: boolean;
  passwordChangedAt: Date | null;
}

export type LoadUser = (userId: string) => Promise<CurrentUserRow | null>;

export function claimsForNewSession(
  user: { id: string; role: Role; name: string | null; passwordChangedAt: Date | null },
  now: number,
): AuthClaims {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    pca: user.passwordChangedAt?.getTime() ?? 0,
    chk: now,
    loginAt: now,
  };
}

export function isAdminSessionExpired(claims: Pick<AuthClaims, "role" | "loginAt">, now: number) {
  return claims.role === "ADMIN" && now - claims.loginAt > ADMIN_SESSION_MAX_MS;
}

/**
 * Called on every authenticated request. Does only arithmetic until the recheck interval has
 * elapsed (or `force` is set after the user changed their password / profile), then reads the user
 * once and either refreshes the claims or marks the session invalid.
 */
export async function refreshClaims(
  claims: AuthClaims,
  loadUser: LoadUser,
  now: number,
  options: { force?: boolean } = {},
): Promise<AuthClaims> {
  if (claims.invalid) return claims;
  if (isAdminSessionExpired(claims, now)) return { ...claims, invalid: true };
  if (!options.force && !needsPasswordRecheck(claims, now)) return claims;

  const user = await loadUser(claims.id);
  if (!user || !user.isActive) return { ...claims, invalid: true };

  if (!options.force && isSessionRevoked(claims, user.passwordChangedAt)) {
    return { ...claims, invalid: true };
  }

  return {
    ...claims,
    name: user.name,
    role: user.role,
    pca: user.passwordChangedAt?.getTime() ?? 0,
    chk: now,
  };
}
