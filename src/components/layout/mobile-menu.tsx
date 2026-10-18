"use client";

import { Menu } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useIdlePreload } from "@/components/layout/use-idle-preload";
import { Button } from "@/components/ui/button";

// The drawer code is not part of the first load (14-performance-and-motion.md): it downloads when
// the browser is idle after the page has loaded, or on the first tap.
const loadDrawer = () => import("@/components/layout/mobile-menu-drawer");
const MobileMenuDrawer = dynamic(() => loadDrawer().then((m) => m.MobileMenuDrawer), {
  ssr: false,
});

/** Drawer menu below 1280px (docs/specs/07-pages.md, Header): the header has search and icons too. */
export function MobileMenu({ hidden = [] }: { hidden?: readonly string[] }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useIdlePreload(loadDrawer);

  return (
    <>
      <Button
        ref={buttonRef}
        variant="ghost"
        size="icon"
        className="xl:hidden"
        aria-label={t("openMenu")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
      >
        <Menu className="size-6" strokeWidth={1.5} aria-hidden />
      </Button>
      {used ? (
        <MobileMenuDrawer
          open={open}
          onOpenChange={setOpen}
          hidden={hidden}
          returnFocusTo={buttonRef}
        />
      ) : null}
    </>
  );
}
