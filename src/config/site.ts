// Static site facts usable on server and client. Business values the owners edit (name, logo,
// WhatsApp number, phone, social links) live in Admin > Settings (src/lib/site-info.ts).
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME || "Krishna Arts",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  logo: {
    emblem: "/brand/logo-emblem.webp",
    full: "/brand/logo-full.webp",
  },
} as const;

/** Main menu, in order (docs/specs/07-pages.md). Keys are next-intl message keys under `nav`. */
/**
 * `prefetch: false` for pages with forms: their code (form validation) would otherwise be
 * downloaded on every page just because the menu links to them.
 */
export const mainNav = [
  { href: "/", key: "home", prefetch: undefined },
  { href: "/shop", key: "shop", prefetch: undefined },
  { href: "/custom-order", key: "custom", prefetch: false },
  { href: "/about", key: "about", prefetch: undefined },
  { href: "/blog", key: "blog", prefetch: undefined },
  { href: "/contact", key: "contact", prefetch: false },
] as const;

export const policyNav = [
  { href: "/shipping-policy", key: "shipping" },
  { href: "/returns-policy", key: "returns" },
  { href: "/privacy-policy", key: "privacy" },
  { href: "/terms", key: "terms" },
] as const;
