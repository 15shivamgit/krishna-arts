"use client";

import { Loader2, Lock, MapPin, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { AddressForm } from "@/components/account/address-form";
import { useRazorpay, type PayResult } from "@/components/checkout/use-razorpay";
import { useErrorText } from "@/components/forms/use-error-text";
import { StoreImage } from "@/components/storefront/store-image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import { apiRequest, type ApiErrorInfo } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { SavedAddress } from "@/services/addresses";
import type { PaymentStart, Quote } from "@/services/checkout";

export interface OpenOrder {
  orderNumber: string;
  total: number;
}

function newKey(): string {
  return (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`)
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 32)
    .padEnd(16, "0");
}

/**
 * One-page checkout (07-pages.md): address -> summary with the zone's shipping -> pay with
 * Razorpay. Totals always come from the server; the total shown is sent back as a guard.
 */
export function CheckoutView({
  addresses: initialAddresses,
  openOrder: initialOpenOrder,
  siteName,
  customsNote,
}: {
  addresses: SavedAddress[];
  openOrder: OpenOrder | null;
  siteName: string;
  customsNote: string;
}) {
  const t = useTranslations("checkout");
  const tc = useTranslations("cart");
  const tp = useTranslations("policies");
  const { apiError } = useErrorText();
  const router = useRouter();
  const { refresh: refreshCart } = useCart();
  const { pay } = useRazorpay();
  const [addresses, setAddresses] = useState(initialAddresses);
  const [addressId, setAddressId] = useState(
    initialAddresses.find((a) => a.isDefault)?.id ?? initialAddresses[0]?.id ?? "",
  );
  const [adding, setAdding] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"pay" | "retry" | "cancel" | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [openOrder, setOpenOrder] = useState<OpenOrder | null>(initialOpenOrder);
  // Coupon: what is typed, and the code the quotes are asked for (owner request 2026-10-18).
  const [couponInput, setCouponInput] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const key = useRef(newKey());

  const errorText = useCallback(
    (error: ApiErrorInfo) =>
      ["OUT_OF_STOCK", "CONFLICT", "NOT_FOUND", "SERVICE_UNAVAILABLE", "PAYMENT_FAILED"].includes(
        error.code,
      )
        ? error.message
        : apiError(error),
    [apiError],
  );

  const loadQuote = useCallback(
    async (id: string, code: string = couponCode) => {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const result = await apiRequest<Quote>("/api/checkout/quote", "POST", {
        addressId: id,
        ...(code ? { couponCode: code } : {}),
      });
      setLoading(false);
      if (result.ok) {
        setQuote(result.data);
        setQuoteError(null);
      } else {
        setQuote(null);
        setQuoteError(errorText(result.error));
      }
    },
    [errorText, couponCode],
  );

  function applyCoupon(code: string) {
    setCouponCode(code);
    setMessage(null);
    key.current = newKey();
    void loadQuote(addressId, code);
  }

  const couponProblemText = quote?.couponProblem
    ? t(`coupon.${quote.couponProblem}`, { amount: formatINR(quote.couponMinOrder ?? 0) })
    : null;

  // First merge a guest cart (any cart request does), then price it for the chosen address.
  useEffect(() => {
    void refreshCart().then(() => loadQuote(addressId));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on arrival
  }, []);

  function choose(id: string) {
    setAddressId(id);
    setMessage(null);
    void loadQuote(id);
  }

  async function handlePay(start: PaymentStart): Promise<void> {
    const result: PayResult = await pay({ ...start, siteName });
    if (result.status === "paid" || result.status === "unverified") {
      void refreshCart();
      router.push(`/checkout/success?order=${result.orderNumber}`);
      return;
    }
    setOpenOrder({ orderNumber: start.orderNumber, total: start.amount });
    setMessage({
      tone: result.status === "dismissed" ? "info" : "error",
      text:
        result.status === "dismissed"
          ? t("dismissed")
          : result.status === "script-error"
            ? t("scriptError")
            : (result.message ?? t("failed")),
    });
  }

  async function placeOrder() {
    if (!quote) return;
    setBusy("pay");
    setMessage(null);
    const result = await apiRequest<PaymentStart>("/api/checkout/place-order", "POST", {
      addressId,
      expectedTotal: quote.total,
      idempotencyKey: key.current,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(quote.coupon ? { couponCode: quote.coupon.code } : {}),
    });
    if (!result.ok) {
      setBusy(null);
      if (result.error.fields?.couponCode) {
        // The coupon stopped working after it was applied: show the new total and why.
        key.current = newKey();
        await loadQuote(addressId);
        setMessage({ tone: "error", text: t("coupon.stopped") });
      } else if (result.error.fields?.expectedTotal) {
        key.current = newKey();
        await loadQuote(addressId);
        setMessage({ tone: "error", text: t("totalChanged") });
      } else {
        setMessage({ tone: "error", text: errorText(result.error) });
        if (result.error.code === "OUT_OF_STOCK") void refreshCart();
      }
      return;
    }
    key.current = newKey();
    await handlePay(result.data);
    setBusy(null);
  }

  async function retry() {
    if (!openOrder) return;
    setBusy("retry");
    setMessage(null);
    const result = await apiRequest<PaymentStart>("/api/payments/razorpay/retry", "POST", {
      orderNumber: openOrder.orderNumber,
    });
    if (!result.ok) {
      setBusy(null);
      setMessage({ tone: "error", text: errorText(result.error) });
      if (result.error.code === "CONFLICT") setOpenOrder(null);
      return;
    }
    await handlePay(result.data);
    setBusy(null);
  }

  async function cancelOpen() {
    if (!openOrder) return;
    setBusy("cancel");
    const result = await apiRequest(`/api/orders/${openOrder.orderNumber}/cancel`, "POST", {});
    setBusy(null);
    setOpenOrder(null);
    setMessage(
      result.ok
        ? { tone: "info", text: t("cancelled") }
        : { tone: "error", text: errorText(result.error) },
    );
    await refreshCart();
    await loadQuote(addressId);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[3fr_2fr] [&>*]:min-w-0">
      <div className="space-y-6">
        {openOrder ? (
          <section
            className="space-y-3 rounded-card border border-highlight bg-surface-muted p-4"
            aria-live="polite"
          >
            <h2 className="font-sans text-base font-semibold">{t("openTitle")}</h2>
            <p className="text-sm">
              {t("openText", { number: openOrder.orderNumber, amount: formatINR(openOrder.total) })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void retry()} disabled={busy !== null}>
                {busy === "retry" ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Lock className="size-4" aria-hidden />
                )}
                {t("payNow")}
              </Button>
              <Button variant="ghost" onClick={() => void cancelOpen()} disabled={busy !== null}>
                {busy === "cancel" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {t("cancelOrder")}
              </Button>
            </div>
          </section>
        ) : null}

        <section className="space-y-3">
          <h2 className="font-sans text-lg font-semibold">{t("address")}</h2>
          {addresses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noAddress")}</p>
          ) : null}
          <ul className="grid gap-3 sm:grid-cols-2">
            {addresses.map((address) => (
              <li key={address.id}>
                <label
                  className={cn(
                    "flex h-full cursor-pointer gap-3 rounded-card border bg-surface p-4 text-sm transition-colors",
                    addressId === address.id
                      ? "border-primary ring-1 ring-primary"
                      : "border-border hover:border-primary/50",
                  )}
                >
                  <input
                    type="radio"
                    name="address"
                    value={address.id}
                    checked={addressId === address.id}
                    onChange={() => choose(address.id)}
                    className="mt-1 size-4 accent-[var(--primary)]"
                  />
                  <span>
                    <span className="block font-medium">{address.fullName}</span>
                    <span className="block text-muted-foreground">
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ""}, {address.city}, {address.state}{" "}
                      {address.pincode}
                    </span>
                    <span className="block text-muted-foreground">{address.phone}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <Button variant="outline" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            {t("addAddress")}
          </Button>
        </section>

        <section className="space-y-2">
          <label htmlFor="checkout-note" className="text-sm font-medium">
            {t("note")}
          </label>
          <Textarea
            id="checkout-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("notePlaceholder")}
            rows={2}
            maxLength={500}
          />
        </section>
      </div>

      <aside className="h-fit space-y-4 rounded-card border border-border bg-surface p-5 lg:sticky lg:top-24">
        <h2 className="font-sans text-lg font-semibold">{t("summary")}</h2>
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t("calculating")}
          </p>
        ) : quoteError ? (
          <div className="space-y-3">
            <FormAlert tone="error">{quoteError}</FormAlert>
            <Link href="/cart" className={buttonVariants({ variant: "outline" })}>
              {tc("viewCart")}
            </Link>
          </div>
        ) : quote ? (
          <>
            <ul className="space-y-3">
              {quote.lines.map((line) => (
                <li key={line.paintingId} className="flex gap-3 text-sm">
                  <span className="relative aspect-[4/5] w-12 shrink-0 overflow-hidden rounded-media border border-border bg-surface-muted">
                    <StoreImage src={line.image} alt="" sizes="48px" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2">{line.title.replace(/^\[Sample\]\s*/, "")}</span>
                    <span className="text-xs text-muted-foreground">
                      {line.quantity} × {formatINR(line.unitPrice)}
                      {line.listPrice ? (
                        <>
                          {" "}
                          <s>
                            <span className="sr-only">{t("regularPrice")} </span>
                            {formatINR(line.listPrice)}
                          </s>
                        </>
                      ) : null}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatINR(line.unitPrice * line.quantity)}</span>
                </li>
              ))}
            </ul>
            {quote.coupon ? (
              <div className="flex items-center justify-between gap-3 rounded-btn border border-success/40 bg-success/5 px-3 py-2 text-sm">
                <span className="font-medium text-success">
                  {t("coupon.applied", { code: quote.coupon.code })}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCouponInput("");
                    applyCoupon("");
                  }}
                >
                  {t("coupon.remove")}
                </Button>
              </div>
            ) : (
              <form
                className="space-y-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (couponInput.trim()) applyCoupon(couponInput.trim());
                }}
              >
                <label htmlFor="coupon-code" className="text-sm font-medium">
                  {t("coupon.label")}
                </label>
                <div className="flex gap-2">
                  <Input
                    id="coupon-code"
                    value={couponInput}
                    onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                    placeholder={t("coupon.placeholder")}
                    autoCapitalize="characters"
                    autoComplete="off"
                    maxLength={30}
                    aria-invalid={couponProblemText ? true : undefined}
                    aria-describedby={couponProblemText ? "coupon-problem" : undefined}
                    className="font-mono"
                  />
                  <Button type="submit" variant="outline" disabled={!couponInput.trim()}>
                    {t("coupon.apply")}
                  </Button>
                </div>
                {couponProblemText ? (
                  <p id="coupon-problem" role="alert" className="text-sm text-destructive">
                    {couponProblemText}
                  </p>
                ) : null}
              </form>
            )}
            <dl className="space-y-1 border-t border-border pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{tc("subtotal")}</dt>
                <dd className="tabular-nums">{formatINR(quote.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t("shipping", { zone: t(quote.zone) })}</dt>
                <dd className="tabular-nums">{formatINR(quote.shipping)}</dd>
              </div>
              {quote.discount > 0 && quote.coupon ? (
                <div className="flex justify-between text-success">
                  <dt>{t("coupon.discount", { code: quote.coupon.code })}</dt>
                  <dd className="tabular-nums">−{formatINR(quote.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between pt-1 text-lg font-semibold">
                <dt>{t("total")}</dt>
                <dd className="tabular-nums">{formatINR(quote.total)}</dd>
              </div>
            </dl>
            {quote.zone === "INTERNATIONAL" ? (
              <p className="text-xs text-muted-foreground">{customsNote || t("customs")}</p>
            ) : null}
          </>
        ) : !addressId ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="size-4" aria-hidden />
            {t("noAddress")}
          </p>
        ) : null}

        {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}

        <Button
          size="lg"
          className="w-full"
          onClick={() => void placeOrder()}
          disabled={!quote || busy !== null || openOrder !== null}
        >
          {busy === "pay" ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <Lock className="size-5" aria-hidden />
          )}
          {busy === "pay" ? t("paying") : t("pay", { amount: formatINR(quote?.total ?? 0) })}
        </Button>
        <p className="text-xs text-muted-foreground">{t("secure")}</p>
        <p className="text-xs text-muted-foreground">
          {t("agree")}{" "}
          <Link href="/terms" className="underline">
            {tp("terms")}
          </Link>{" "}
          ·{" "}
          <Link href="/returns-policy" className="underline">
            {tp("returns")}
          </Link>
        </p>
      </aside>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogTitle className="font-heading text-xl">{t("addAddress")}</DialogTitle>
          <DialogDescription className="sr-only">{t("addAddress")}</DialogDescription>
          <AddressForm
            first={addresses.length === 0}
            onCancel={() => setAdding(false)}
            onSaved={(address) => {
              setAddresses((current) => [
                address,
                ...current.filter((item) => item.id !== address.id),
              ]);
              setAdding(false);
              choose(address.id);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
