import { getToken } from "next-auth/jwt";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { evaluateAccess } from "@/lib/route-access";
import { isSecureRequest } from "@/lib/secure-cookie";

// 1) Access rules from the session JWT only (no database): redirects for /account and /admin,
//    401/403 JSON for /api/account and /api/admin. Routes and pages still check for themselves.
// 2) Locale routing for storefront pages (English at "/", Hindi at "/hi").
const intl = createIntlMiddleware(routing);

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const secret = process.env.AUTH_SECRET;
  const token = secret
    ? await getToken({
        req: request,
        secret,
        secureCookie: isSecureRequest(request.nextUrl.protocol),
      })
    : null;

  const decision = evaluateAccess(pathname, search, token as Parameters<typeof evaluateAccess>[2]);
  if (decision.type === "redirect") return NextResponse.redirect(new URL(decision.to, request.url));
  if (decision.type === "json") {
    return NextResponse.json(
      { success: false, error: { code: decision.code, message: decision.message } },
      { status: decision.status },
    );
  }

  // APIs and the (English-only) admin panel are outside the locale routing.
  if (pathname.startsWith("/api/") || pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.next();
  }
  return intl(request);
}

export const config = {
  matcher: [
    // Storefront pages: everything except APIs, Next.js internals and files with an extension.
    "/((?!api|_next|_vercel|.*\\..*).*)",
    "/api/account/:path*",
    "/api/admin/:path*",
  ],
};
