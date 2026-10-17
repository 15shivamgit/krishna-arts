"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** EN / हिं toggle: the same page in the other language. */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === "en" ? "hi" : "en";

  return (
    <Link
      href={pathname}
      locale={other}
      hrefLang={other}
      aria-label={t("switchLanguage")}
      title={t("switchLanguage")}
      className={cn(
        "inline-flex h-11 min-w-11 items-center justify-center rounded-btn border border-border px-3 text-sm font-semibold text-secondary transition-colors duration-micro ease-smooth hover:bg-surface-muted",
        className,
      )}
    >
      {t("languageShort")}
    </Link>
  );
}
