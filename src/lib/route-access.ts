import type { AuthClaims } from "@/lib/auth-token";
import { isAdminSessionExpired } from "@/lib/auth-token";
import { safeRedirectPath } from "@/lib/redirect";

// Access rules for the edge middleware, as a pure function so they can be unit tested (Kratavo
// route-access.ts plus the /hi locale prefix). Server routes still enforce roles themselves
// (requireUser / requireAdmin): this is the first line, not the only one.

export type AccessDecision =
  | { type: "allow" }
  | { type: "redirect"; to: string }
  | { type: "json"; status: 401 | 403; code: "UNAUTHENTICATED" | "FORBIDDEN"; message: string };

type TokenLike = Partial<AuthClaims> | null;

const LOCALE_PREFIX = "/hi";

/** "/hi/account" -> { prefix: "/hi", path: "/account" }; "/account" -> { prefix: "", path: "/account" }. */
export function splitLocale(pathname: string): { prefix: string; path: string } {
  if (pathname === LOCALE_PREFIX) return { prefix: LOCALE_PREFIX, path: "/" };
  if (pathname.startsWith(`${LOCALE_PREFIX}/`)) {
    return { prefix: LOCALE_PREFIX, path: pathname.slice(LOCALE_PREFIX.length) };
  }
  return { prefix: "", path: pathname };
}

function isAuthenticated(token: TokenLike, now: number): token is Partial<AuthClaims> {
  if (!token || !token.id || token.invalid) return false;
  if (token.role === "ADMIN" && typeof token.loginAt === "number") {
    return !isAdminSessionExpired({ role: "ADMIN", loginAt: token.loginAt }, now);
  }
  return true;
}

const AUTH_PAGES = ["/login", "/register", "/forgot-password"];

function loginRedirect(prefix: string, target: string): AccessDecision {
  const callback = safeRedirectPath(target);
  return { type: "redirect", to: `${prefix}/login?callbackUrl=${encodeURIComponent(callback)}` };
}

export function evaluateAccess(
  pathname: string,
  search: string,
  token: TokenLike,
  now: number = Date.now(),
): AccessDecision {
  const authenticated = isAuthenticated(token, now);
  const isAdmin = authenticated && token?.role === "ADMIN";

  // APIs: JSON answers, never redirects.
  const isAdminApi = pathname === "/api/admin" || pathname.startsWith("/api/admin/");
  const isAccountApi = pathname === "/api/account" || pathname.startsWith("/api/account/");
  if (isAdminApi || isAccountApi) {
    if (!authenticated) {
      return { type: "json", status: 401, code: "UNAUTHENTICATED", message: "Please log in." };
    }
    if (isAdminApi && !isAdmin) {
      return { type: "json", status: 403, code: "FORBIDDEN", message: "Not allowed." };
    }
    return { type: "allow" };
  }

  // The admin panel is English only and has no locale prefix.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!authenticated) return loginRedirect("", `${pathname}${search}`);
    if (!isAdmin) return { type: "redirect", to: "/account?denied=admin" };
    return { type: "allow" };
  }

  const { prefix, path } = splitLocale(pathname);
  const needsLogin = ["/account", "/checkout"].some(
    (root) => path === root || path.startsWith(`${root}/`),
  );
  if (needsLogin) {
    if (!authenticated) return loginRedirect(prefix, `${pathname}${search}`);
    return { type: "allow" };
  }

  // Already signed in: skip the login and register pages.
  if (authenticated && AUTH_PAGES.includes(path)) {
    return { type: "redirect", to: isAdmin ? "/admin" : `${prefix}/account` };
  }

  return { type: "allow" };
}
