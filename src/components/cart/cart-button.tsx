"use client";

import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCart } from "@/components/cart/cart-provider";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Header cart icon with the count. It is a link to /cart (works without JavaScript); with
 * JavaScript it opens the drawer. The icon bounces when a painting is added (300 ms, transform).
 */
export function CartButton({ className }: { className: string }) {
  const t = useTranslations("cart");
  const { count, bump, setOpen } = useCart();
  return (
    <>
      <Link
        href="/cart"
        prefetch={false}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
        aria-label={t("open", { count })}
        title={t("title")}
        className={cn(className, "relative")}
      >
        <ShoppingBag
          key={bump}
          className={cn("size-5", bump > 0 && "animate-cart-bounce motion-reduce:animate-none")}
          strokeWidth={1.5}
          aria-hidden
        />
        {count > 0 ? (
          <span
            aria-hidden
            className="absolute right-1 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground"
          >
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </Link>
      <CartDrawer />
    </>
  );
}
