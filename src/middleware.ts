import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

// Locale routing for the storefront. Phase 3 adds the auth checks (route-access.ts) here.
export default createMiddleware(routing);

export const config = {
  // Everything except the API, the admin panel, Next.js internals and files with an extension.
  matcher: ["/((?!api|admin|_next|_vercel|.*\\..*).*)"],
};
