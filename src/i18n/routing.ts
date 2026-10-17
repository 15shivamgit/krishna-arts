import { defineRouting } from "next-intl/routing";

// English at "/", Hindi at "/hi/..." (DECISIONS.md, i18n). The admin panel is outside this routing.
export const routing = defineRouting({
  locales: ["en", "hi"],
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export type AppLocale = (typeof routing.locales)[number];
