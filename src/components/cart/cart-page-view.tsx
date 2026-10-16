"use client";

import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { CartLines } from "@/components/cart/cart-lines";
import { useCart } from "@/components/cart/cart-provider";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";

/** Full cart page (07-pages.md, Cart). The cart is per visitor, so it loads in the browser. */
export function CartPageView({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("cart");
  const { cart, refresh } = useCart();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void refresh().finally(() => setReady(true));
  }, [refresh]);

  if (!ready && !cart) {
    return (
      <div className="space-y-3" aria-busy="true">
        {Array.from({ length: 2 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-card" />
        ))}
      </div>
    );
  }

  const lines = cart?.lines ?? [];
  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border bg-surface px-6 py-14 text-center">
        <ShoppingBag className="size-10 text-muted-foreground" strokeWidth={1.25} aria-hidden />
        <p className="font-medium">{t("empty")}</p>
        <p className="text-sm text-muted-foreground">{t("emptyText")}</p>
        <Link href="/shop" className={buttonVariants()}>
          {t("continue")}
        </Link>
      </div>
    );
  }

  const blocked = Boolean(cart?.hasUnavailable) || (cart?.count ?? 0) === 0;
  return (
    <div className="grid gap-8 lg:grid-cols-[2fr_1fr] [&>*]:min-w-0">
      <section className="rounded-card border border-border bg-surface px-4">
        <CartLines lines={lines} />
      </section>
      <aside className="h-fit space-y-4 rounded-card border border-border bg-surface p-5 lg:sticky lg:top-24">
        <div className="flex items-baseline justify-between">
          <span className="text-muted-foreground">{t("subtotal")}</span>
          <span className="text-xl font-semibold tabular-nums">
            {formatINR(cart?.subtotal ?? 0)}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("shippingFrom", { amount: formatINR(cart?.shippingFrom ?? 0) })}
        </p>
        <Link
          href="/checkout"
          aria-disabled={blocked}
          className={buttonVariants({
            size: "lg",
            className: "w-full aria-disabled:pointer-events-none aria-disabled:opacity-50",
          })}
        >
          {t("checkout")}
        </Link>
        {!signedIn ? <p className="text-xs text-muted-foreground">{t("loginNote")}</p> : null}
        <Link href="/shop" className={buttonVariants({ variant: "ghost", className: "w-full" })}>
          {t("continue")}
        </Link>
      </aside>
    </div>
  );
}
