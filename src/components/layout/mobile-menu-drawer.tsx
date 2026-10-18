"use client";

import { UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { NavLinks } from "@/components/layout/nav-links";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";

/** The drawer behind the header menu button; loaded lazily by MobileMenu (Radix Dialog is ~12 KB). */
export function MobileMenuDrawer({
  open,
  onOpenChange,
  hidden,
  returnFocusTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hidden: readonly string[];
  /** The menu button; it is not a Radix trigger, so focus is returned to it by hand. */
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("nav");
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        closeLabel={t("closeMenu")}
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
        <div className="mt-auto flex items-center gap-2">
          <LanguageSwitch />
          <ThemeToggle className="border border-border" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
