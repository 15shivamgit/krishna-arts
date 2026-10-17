import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

// /robots.txt: the store is open to search engines; the admin, APIs, account, cart, checkout and
// login pages are not (they are also marked noindex).
export default function robots(): MetadataRoute.Robots {
  const privatePaths = [
    "/admin",
    "/api/",
    "/account",
    "/cart",
    "/checkout",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ];
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...privatePaths, ...privatePaths.map((path) => `/hi${path}`)].filter(
        (path) => path !== "/hi/admin" && path !== "/hi/api/",
      ),
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
