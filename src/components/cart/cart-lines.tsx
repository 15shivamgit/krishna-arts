"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { StoreImage } from "@/components/storefront/store-image";
import { Select } from "@/components/ui/select";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CartLine } from "@/services/cart";

/** Cart lines with picture, price, quantity (only when more than one exists) and remove. */
export function CartLines({
  lines,
  compact = false,
  onNavigate,
}: {
  lines: CartLine[];
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const t = useTranslations("cart");
  const { update, remove } = useCart();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function run(id: string, action: () => Promise<{ ok: boolean }>) {
    setBusy(id);
    setError(false);
    const result = await action();
    setBusy(null);
    if (!result.ok) setError(true);
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {t("error")}
        </p>
      ) : null}
      <ul className="divide-y divide-border">
        {lines.map((line) => (
          <li key={line.id} className={cn("flex gap-3 py-3", !line.available && "opacity-70")}>
            <Link
              href={`/shop/${line.slug}`}
              onClick={onNavigate}
              className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-media border border-border bg-surface-muted md:w-20"
            >
              <StoreImage src={line.image} alt="" sizes="80px" />
            </Link>
            <div className="min-w-0 flex-1 space-y-1">
              <Link
                href={`/shop/${line.slug}`}
                onClick={onNavigate}
                className="line-clamp-2 text-sm font-medium hover:underline"
              >
                {line.title}
              </Link>
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold tabular-nums text-primary">
                {formatINR(line.price * line.quantity)}
                {line.listPrice && line.available ? (
                  <s className="text-xs font-normal text-muted-foreground">
                    <span className="sr-only">{t("regularPrice")} </span>
                    {formatINR(line.listPrice * line.quantity)}
                  </s>
                ) : null}
              </p>
              {!line.available ? (
                <p className="text-xs text-destructive">{t("unavailable")}</p>
              ) : null}
              <div className="flex items-center gap-2">
                {line.available && line.stock > 1 && !compact ? (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    {t("quantity")}
                    <Select
                      value={line.quantity}
                      onChange={(event) =>
                        void run(line.id, () => update(line.id, Number(event.target.value)))
                      }
                      className="h-9 w-20 text-sm"
                      disabled={busy === line.id}
                    >
                      {Array.from({ length: Math.min(line.stock, 10) }, (_, index) => (
                        <option key={index + 1} value={index + 1}>
                          {index + 1}
                        </option>
                      ))}
                    </Select>
                  </label>
                ) : null}
                <button
                  type="button"
                  onClick={() => void run(line.id, () => remove(line.id))}
                  aria-label={t("removeItem", { title: line.title })}
                  disabled={busy === line.id}
                  className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-btn px-2 text-xs text-muted-foreground hover:bg-surface-muted hover:text-destructive"
                >
                  {busy === line.id ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Trash2 className="size-4" aria-hidden />
                  )}
                  {t("remove")}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
