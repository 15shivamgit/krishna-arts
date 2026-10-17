"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { NavLinks } from "@/components/layout/nav-links";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** Drawer menu below 768px (docs/specs/07-pages.md, Header). */
export function MobileMenu({ hidden = [] }: { hidden?: readonly string[] }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label={t("openMenu")}>
          <Menu className="size-6" strokeWidth={1.5} aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" closeLabel={t("closeMenu")}>
        <SheetTitle className="font-heading text-2xl text-secondary">{t("menu")}</SheetTitle>
        <SheetDescription className="sr-only">{t("menu")}</SheetDescription>
        <nav aria-label={t("menu")}>
          <NavLinks vertical hidden={hidden} onNavigate={() => setOpen(false)} />
        </nav>
        <div className="mt-auto flex items-center gap-2">
          <LanguageSwitch />
          <ThemeToggle className="border border-border" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
