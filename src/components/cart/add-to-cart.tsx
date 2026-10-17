"use client";

import { Loader2, ShoppingBag, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";

/** "Add to cart" opens the drawer; "Buy now" adds and goes straight to checkout (07-pages.md). */
export function AddToCart({ paintingId }: { paintingId: string }) {
  const t = useTranslations("cart");
  const { apiError } = useErrorText();
  const router = useRouter();
  const { cart, add } = useCart();
  const [busy, setBusy] = useState<"add" | "buy" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inCart =
    cart?.lines.some((line) => line.paintingId === paintingId && line.available) ?? false;

  async function run(kind: "add" | "buy") {
    setBusy(kind);
    setError(null);
    const result = await add(paintingId, { openDrawer: kind === "add" });
    if (!result.ok) {
      setBusy(null);
      setError(
        result.error.code === "OUT_OF_STOCK" || result.error.code === "NOT_FOUND"
          ? result.error.message
          : apiError(result.error),
      );
      return;
    }
    if (kind === "buy") {
      router.push("/checkout");
      return;
    }
    setBusy(null);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          size="lg"
          className="sm:flex-1"
          onClick={() => void run("buy")}
          disabled={busy !== null}
        >
          {busy === "buy" ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <Zap className="size-5" aria-hidden />
          )}
          {t("buyNow")}
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="sm:flex-1"
          onClick={() => void run("add")}
          disabled={busy !== null}
        >
          {busy === "add" ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <ShoppingBag className="size-5" aria-hidden />
          )}
          {busy === "add" ? t("adding") : inCart ? t("inCart") : t("add")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
