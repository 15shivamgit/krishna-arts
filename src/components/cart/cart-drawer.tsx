"use client";

import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { CartLines } from "@/components/cart/cart-lines";
import { useCart } from "@/components/cart/cart-provider";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";

/** Slides in from the right after "Add to cart" (or the cart icon); checkout is one tap away. */
export function CartDrawer() {
  const t = useTranslations("cart");
  const { cart, open, setOpen } = useCart();
  const lines = cart?.lines ?? [];
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        closeLabel={t("continue")}
        className="w-full max-w-md overflow-y-auto sm:w-[90%]"
      >
        <SheetTitle className="pr-10 font-heading text-xl text-secondary">{t("title")}</SheetTitle>
        <SheetDescription className="sr-only">{t("title")}</SheetDescription>
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
            <ShoppingBag className="size-10 text-muted-foreground" strokeWidth={1.25} aria-hidden />
            <p className="font-medium">{t("empty")}</p>
            <Link href="/shop" onClick={close} className={buttonVariants({ variant: "outline" })}>
              {t("continue")}
            </Link>
          </div>
        ) : (
          <>
            <CartLines lines={lines} compact onNavigate={close} />
            <div className="mt-auto space-y-3 border-t border-border pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">{t("subtotal")}</span>
                <span className="text-lg font-semibold tabular-nums">
                  {formatINR(cart?.subtotal ?? 0)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("shippingFrom", { amount: formatINR(cart?.shippingFrom ?? 0) })}
              </p>
              <Link
                href="/checkout"
                onClick={close}
                aria-disabled={cart?.hasUnavailable || (cart?.count ?? 0) === 0}
                className={buttonVariants({
                  size: "lg",
                  className: "w-full aria-disabled:pointer-events-none aria-disabled:opacity-50",
                })}
              >
                {t("checkout")}
              </Link>
              <Link
                href="/cart"
                onClick={close}
                className={buttonVariants({ variant: "ghost", className: "w-full" })}
              >
                {t("viewCart")}
              </Link>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
