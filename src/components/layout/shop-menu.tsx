"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { usePriceRangeText } from "@/components/layout/use-price-range-text";
import { Link, usePathname } from "@/i18n/navigation";
import { PRICE_RANGES, priceRangeHref } from "@/lib/price-ranges";
import { cn } from "@/lib/utils";

export interface MenuCategory {
  slug: string;
  name: string;
  /** Set for a sub-category; the list keeps it right after its main category. */
  parentSlug: string | null;
}

/**
 * Desktop "Shop" menu in the header's second row: themes (categories) and price ranges, the way
 * large art shops group their catalogue. A disclosure (button + panel of links), so it works with
 * the keyboard and screen readers; it also opens on hover with a mouse.
 */
export function ShopMenu({ categories }: { categories: readonly MenuCategory[] }) {
  const t = useTranslations("nav");
  const priceText = usePriceRangeText();
  const pathname = usePathname();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const active = pathname === "/shop" || pathname.startsWith("/shop/");

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const close = () => setOpen(false);
  const linkClass =
    "flex min-h-10 items-center rounded-btn px-3 text-sm text-foreground transition-colors duration-micro hover:bg-surface-muted hover:text-primary";

  return (
    <div
      ref={rootRef}
      className="relative"
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse") return;
        closeTimer.current = window.setTimeout(close, 150);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(event) => {
          // With a mouse, hovering has already opened it; a click must not close it again.
          // Keyboard (Enter/Space) and touch toggle it.
          const pointer = (event.nativeEvent as PointerEvent).pointerType;
          setOpen((value) => (pointer === "mouse" ? true : !value));
        }}
        className={cn(
          "inline-flex min-h-11 items-center gap-1 rounded-btn px-3 text-[0.95rem] font-medium transition-colors duration-micro hover:bg-white/10",
          active && "underline decoration-brand decoration-2 underline-offset-8",
        )}
      >
        {t("shop")}
        <ChevronDown
          className={cn(
            "size-4 transition-transform duration-micro motion-reduce:transition-none",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute left-0 top-full z-50 mt-1 w-[34rem] rounded-card border border-border bg-surface p-5 text-foreground shadow-lg"
      >
        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("themes")}
            </p>
            <ul>
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/shop?category=${category.slug}`}
                    onClick={close}
                    className={cn(linkClass, category.parentSlug && "pl-7 text-muted-foreground")}
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("byPrice")}
            </p>
            <ul>
              {PRICE_RANGES.map((range) => (
                <li key={priceRangeHref(range)}>
                  <Link href={priceRangeHref(range)} onClick={close} className={linkClass}>
                    {priceText(range)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-3">
          <Link
            href="/shop"
            onClick={close}
            className="inline-flex min-h-10 items-center gap-1.5 px-3 text-sm font-semibold text-primary hover:underline"
          >
            {t("allPaintings")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            href="/custom-order"
            prefetch={false}
            onClick={close}
            className="inline-flex min-h-10 items-center gap-1.5 px-3 text-sm font-semibold text-primary hover:underline"
          >
            {t("madeForYou")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
