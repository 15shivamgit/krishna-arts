// Cheap JWT invalidation after a password change (Kratavo ADR-019).
//
// Design: the JWT carries `pca` (the user's passwordChangedAt in epoch ms, 0 if never changed) and
// `chk` (when we last compared it with the database). The auth `jwt` callback calls
// `needsPasswordRecheck` on every request, which is pure arithmetic. Only when the interval has
// elapsed (default 5 minutes) does it read `User.passwordChangedAt` once and call
// `isSessionRevoked`. Cost: one indexed primary-key read per active session per interval, never
// one per request. Sensitive actions (change password, admin writes) can force a recheck.

export const PASSWORD_RECHECK_INTERVAL_MS = 5 * 60_000;

export interface SessionValidityClaims {
  /** passwordChangedAt at the time the token was issued/last verified, epoch ms (0 = never). */
  pca: number;
  /** Epoch ms of the last database comparison. */
  chk: number;
}

export function needsPasswordRecheck(
  claims: SessionValidityClaims,
  now: number,
  intervalMs: number = PASSWORD_RECHECK_INTERVAL_MS,
): boolean {
  return now - claims.chk >= intervalMs;
}

/** True when the password changed after this token was issued, so the session must end. */
export function isSessionRevoked(
  claims: SessionValidityClaims,
  currentPasswordChangedAt: Date | null,
): boolean {
  const current = currentPasswordChangedAt?.getTime() ?? 0;
  return current > claims.pca;
}
