import { getServerSession } from "next-auth";
import { encode, getToken } from "next-auth/jwt";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import type { Role } from "@/generated/prisma/client";
import { getAuthOptions, SESSION_MAX_AGE_SECONDS } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { isSecureRequest } from "@/lib/secure-cookie";

// Server-side session helpers used by every protected route and page. Middleware is the first
// line; these are the authoritative checks (docs/specs/02-architecture.md, Access control).

export interface SessionUser {
  id: string;
  email: string | null;
  name: string | null;
  role: Role;
}

/** The signed-in user from the JWT, or null. A session marked invalid counts as signed out. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getServerSession(getAuthOptions());
  const user = session?.user;
  if (!user?.id) return null;
  return { id: user.id, email: user.email ?? null, name: user.name ?? null, role: user.role };
}

/** For route handlers: throws UNAUTHENTICATED (401). */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Please log in to continue.");
  return user;
}

/** Pure role check shared by requireAdmin and requireAdminPage (unit tested). */
export function assertAdminRow(row: { role: Role; isActive: boolean } | null): void {
  if (!row || !row.isActive) throw new AppError("UNAUTHENTICATED", "Please log in to continue.");
  if (row.role !== "ADMIN") throw new AppError("FORBIDDEN", "You do not have access to this.");
}

/**
 * For admin APIs: 401 or 403. The role is re-read from the database so a removed or deactivated
 * admin loses access at once, not after the JWT recheck interval.
 */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  const row = await getPrisma().user.findUnique({
    where: { id: user.id },
    select: { role: true, isActive: true },
  });
  assertAdminRow(row);
  return { ...user, role: "ADMIN" };
}

/** "/hi" for Hindi pages, "" for English. */
export function localePrefix(locale: string): string {
  return locale === "hi" ? "/hi" : "";
}

/**
 * For server-rendered account pages: redirects to the (localized) login page instead of throwing.
 * `path` is the page path without the locale prefix, e.g. "/account/addresses".
 */
export async function requireUserPage(locale: string, path = "/account"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    const prefix = localePrefix(locale);
    redirect(`${prefix}/login?callbackUrl=${encodeURIComponent(`${prefix}${path}`)}`);
  }
  return user;
}

/** For the admin panel layout (English, no locale prefix). Role re-read from the database. */
export async function requireAdminPage(path = "/admin"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(path)}`);
  const row = await getPrisma().user.findUnique({
    where: { id: user.id },
    select: { role: true, isActive: true },
  });
  if (!row || !row.isActive || row.role !== "ADMIN") redirect("/account?denied=admin");
  return { ...user, role: "ADMIN" };
}

const SESSION_COOKIE = "next-auth.session-token";

/**
 * Re-issues the session cookie with fresh claims after a server-side change (password or name).
 * Done on the server on purpose: a client-triggered session update could dodge the
 * passwordChangedAt revocation (Kratavo ADR-021).
 */
export async function reissueSessionCookie(
  request: NextRequest,
  response: NextResponse,
  patch: { pca?: number; name?: string | null },
): Promise<void> {
  const secret = getEnv().AUTH_SECRET;
  const secureCookie = isSecureRequest(request.nextUrl.protocol);
  const token = await getToken({ req: request, secret, secureCookie });
  if (!token || token.invalid) return;

  const next = {
    ...token,
    ...(patch.pca !== undefined ? { pca: patch.pca, chk: Date.now() } : {}),
    ...(patch.name !== undefined ? { name: patch.name } : {}),
  };
  const value = await encode({ token: next, secret, maxAge: SESSION_MAX_AGE_SECONDS });
  response.cookies.set(`${secureCookie ? "__Secure-" : ""}${SESSION_COOKIE}`, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}
