"use client";

import { UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { NavLinks } from "@/components/layout/nav-links";
import type { MenuCategory } from "@/components/layout/shop-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { usePriceRangeText } from "@/components/layout/use-price-range-text";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { PRICE_RANGES, priceRangeHref } from "@/lib/price-ranges";

const chip =
  "inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm transition-colors duration-micro hover:border-primary hover:text-primary";

/** The drawer behind the header menu button; loaded lazily by MobileMenu (Radix Dialog is ~12 KB). */
export function MobileMenuDrawer({
  open,
  onOpenChange,
  hidden,
  categories,
  returnFocusTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hidden: readonly string[];
  categories: readonly MenuCategory[];
  /** The menu button; it is not a Radix trigger, so focus is returned to it by hand. */
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("nav");
  const priceText = usePriceRangeText();
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        closeLabel={t("closeMenu")}
        className="overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        <SheetTitle className="font-heading text-2xl text-secondary">{t("menu")}</SheetTitle>
        <SheetDescription className="sr-only">{t("menu")}</SheetDescription>
        <nav aria-label={t("menu")}>
          <NavLinks vertical hidden={hidden} onNavigate={close} />
        </nav>
        <Link
          href="/account"
          prefetch={false}
          onClick={close}
          className="inline-flex min-h-11 items-center gap-2 rounded-btn px-3 text-lg font-medium hover:bg-surface-muted"
        >
          <UserRound className="size-5" strokeWidth={1.5} aria-hidden />
          {t("account")}
        </Link>

        {categories.length > 0 ? (
          <section
            aria-labelledby="drawer-themes"
            className="space-y-2 border-t border-border pt-4"
          >
            <h3
              id="drawer-themes"
              className="px-1 font-sans text-sm font-semibold text-muted-foreground"
            >
              {t("themes")}
            </h3>
            <ul className="flex flex-wrap gap-2">
              {categories
                .filter((category) => !category.parentSlug)
                .map((category) => (
                  <li key={category.slug}>
                    <Link href={`/shop?category=${category.slug}`} onClick={close} className={chip}>
                      {category.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="drawer-prices" className="space-y-2">
          <h3
            id="drawer-prices"
            className="px-1 font-sans text-sm font-semibold text-muted-foreground"
          >
            {t("byPrice")}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {PRICE_RANGES.map((range) => (
              <li key={priceRangeHref(range)}>
                <Link href={priceRangeHref(range)} onClick={close} className={chip}>
                  {priceText(range)}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-auto flex items-center gap-2 pt-2">
          <LanguageSwitch />
          <ThemeToggle className="border border-border" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
