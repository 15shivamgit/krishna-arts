// Static site facts usable on server and client. Business values the owners edit (WhatsApp number,
// phone, social links) move to Admin > Settings in Phase 4 and replace these placeholders.
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME || "Krishna Arts",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  logo: {
    emblem: "/brand/logo-emblem.webp",
    full: "/brand/logo-full.webp",
  },
  // [OWNER] Placeholder until Settings exist (Phase 4). Null keeps the WhatsApp button on /contact.
  whatsappNumber: null as string | null,
} as const;

/** Main menu, in order (docs/specs/07-pages.md). Keys are next-intl message keys under `nav`. */
export const mainNav = [
  { href: "/", key: "home" },
  { href: "/shop", key: "shop" },
  { href: "/custom-order", key: "custom" },
  { href: "/about", key: "about" },
  { href: "/contact", key: "contact" },
] as const;

export const policyNav = [
  { href: "/shipping-policy", key: "shipping" },
  { href: "/returns-policy", key: "returns" },
  { href: "/privacy-policy", key: "privacy" },
  { href: "/terms", key: "terms" },
] as const;
