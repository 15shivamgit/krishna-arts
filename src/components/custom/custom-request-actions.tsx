"use client";

import { Loader2, Lock, Plus, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AddressForm } from "@/components/account/address-form";
import { useRazorpay } from "@/components/checkout/use-razorpay";
import { useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/form-alert";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { apiRequest, type ApiErrorInfo } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { SavedAddress } from "@/services/addresses";
import type { CustomPayStage, CustomPaymentStart } from "@/services/custom-requests";

type Due = { stage: CustomPayStage; amount: number } | null;
type Message = { tone: "error" | "info" | "success"; text: string } | null;

/**
 * The customer's buttons on a custom request (07-pages.md, Account): accept the quote (choose the
 * delivery address, then pay the advance), decline it, or pay the balance. Amounts come from the
 * server; the amount shown is sent back as a guard.
 */
export function CustomRequestActions({
  requestNumber,
  canRespond,
  due,
  addresses: initialAddresses,
  siteName,
}: {
  requestNumber: string;
  canRespond: boolean;
  due: Due;
  addresses: SavedAddress[];
  siteName: string;
}) {
  const t = useTranslations("custom");
  const { apiError } = useErrorText();
  const router = useRouter();
  const { pay } = useRazorpay();
  const [busy, setBusy] = useState<"pay" | "accept" | "decline" | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [addresses, setAddresses] = useState(initialAddresses);
  const [addressId, setAddressId] = useState(
    initialAddresses.find((a) => a.isDefault)?.id ?? initialAddresses[0]?.id ?? "",
  );
  const [adding, setAdding] = useState(initialAddresses.length === 0);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const errorText = (error: ApiErrorInfo) =>
    ["CONFLICT", "NOT_FOUND", "SERVICE_UNAVAILABLE", "PAYMENT_FAILED"].includes(error.code)
      ? error.message
      : apiError(error);

  async function payNow(amount: number) {
    setBusy("pay");
    setMessage(null);
    const started = await apiRequest<CustomPaymentStart>(
      `/api/custom-requests/${requestNumber}/pay`,
      "POST",
      { expectedAmount: amount },
    );
    if (!started.ok) {
      setBusy(null);
      setMessage({
        tone: "error",
        text: started.error.fields?.expectedAmount ? t("amountChanged") : errorText(started.error),
      });
      router.refresh();
      return;
    }
    const result = await pay({
      ...started.data,
      orderNumber: requestNumber,
      siteName,
      description: `${t("request", { number: requestNumber })} · ${t(started.data.stage === "balance" ? "BALANCE" : started.data.stage === "full" ? "FULL" : "ADVANCE")}`,
    });
    setBusy(null);
    if (result.status === "paid") {
      setMessage({ tone: "success", text: t("payDone") });
      router.refresh();
    } else if (result.status === "unverified") {
      // The webhook completes it; check again in a few seconds.
      setMessage({ tone: "info", text: t("payPending") });
      window.setTimeout(() => router.refresh(), 4000);
      window.setTimeout(() => router.refresh(), 12000);
    } else {
      setMessage({
        tone: result.status === "dismissed" ? "info" : "error",
        text:
          result.status === "dismissed"
            ? t("dismissed")
            : result.status === "script-error"
              ? t("scriptError")
              : (result.message ?? t("failed")),
      });
      router.refresh();
    }
  }

  async function accept() {
    if (!addressId) {
      setDialogError(t("noAddress"));
      return;
    }
    setBusy("accept");
    setDialogError(null);
    const result = await apiRequest<{ due: Due }>(
      `/api/custom-requests/${requestNumber}/respond`,
      "POST",
      { accept: true, addressId },
    );
    if (!result.ok) {
      setBusy(null);
      setDialogError(errorText(result.error));
      return;
    }
    setAccepting(false);
    if (result.data.due) {
      await payNow(result.data.due.amount);
    } else {
      setBusy(null);
      router.refresh();
    }
  }

  async function decline() {
    setBusy("decline");
    setDialogError(null);
    const result = await apiRequest(`/api/custom-requests/${requestNumber}/respond`, "POST", {
      accept: false,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    });
    setBusy(null);
    if (!result.ok) {
      setDialogError(errorText(result.error));
      return;
    }
    setDeclining(false);
    router.refresh();
  }

  const amount = due ? formatINR(due.amount) : "";

  return (
    <div className="space-y-3">
      {message ? (
        <div aria-live="polite">
          <FormAlert tone={message.tone}>{message.text}</FormAlert>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {canRespond ? (
          <>
            <Button
              size="lg"
              onClick={() => {
                setDialogError(null);
                setAccepting(true);
              }}
              disabled={busy !== null}
            >
              {busy === "pay" || busy === "accept" ? (
                <Loader2 className="size-5 animate-spin" aria-hidden />
              ) : (
                <Lock className="size-5" aria-hidden />
              )}
              {due ? t("accept", { amount }) : t("acceptNoAdvance")}
            </Button>
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => {
                setDialogError(null);
                setDeclining(true);
              }}
              disabled={busy !== null}
            >
              <XCircle className="size-4" aria-hidden />
              {t("decline")}
            </Button>
          </>
        ) : due ? (
          <Button size="lg" onClick={() => void payNow(due.amount)} disabled={busy !== null}>
            {busy === "pay" ? (
              <Loader2 className="size-5 animate-spin" aria-hidden />
            ) : (
              <Lock className="size-5" aria-hidden />
            )}
            {due.stage === "balance" ? t("payBalance", { amount }) : t("payAdvance", { amount })}
          </Button>
        ) : null}
      </div>
      {canRespond || due ? <p className="text-xs text-muted-foreground">{t("secure")}</p> : null}

      <Dialog open={accepting} onOpenChange={(value) => busy === null && setAccepting(value)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogTitle className="font-heading text-xl">{t("acceptTitle")}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {due ? t("acceptText", { amount }) : t("acceptTextNoPay")}
          </DialogDescription>
          {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
          {adding ? (
            <AddressForm
              first={addresses.length === 0}
              onCancel={() => setAdding(false)}
              onSaved={(address) => {
                setAddresses((current) => [
                  address,
                  ...current.filter((item) => item.id !== address.id),
                ]);
                setAddressId(address.id);
                setAdding(false);
              }}
            />
          ) : (
            <>
              <ul className="space-y-2">
                {addresses.map((address) => (
                  <li key={address.id}>
                    <label
                      className={cn(
                        "flex cursor-pointer gap-3 rounded-card border bg-surface p-3 text-sm",
                        addressId === address.id
                          ? "border-primary ring-1 ring-primary"
                          : "border-border hover:border-primary/50",
                      )}
                    >
                      <input
                        type="radio"
                        name="custom-address"
                        value={address.id}
                        checked={addressId === address.id}
                        onChange={() => setAddressId(address.id)}
                        className="mt-1 size-4 accent-[var(--primary)]"
                      />
                      <span>
                        <span className="block font-medium">{address.fullName}</span>
                        <span className="block text-muted-foreground">
                          {address.line1}
                          {address.line2 ? `, ${address.line2}` : ""}, {address.city},{" "}
                          {address.state} {address.pincode}
                        </span>
                        <span className="block text-muted-foreground">{address.phone}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden />
                {t("addAddress")}
              </Button>
              <div className="flex justify-end gap-2">
                <DialogClose asChild>
                  <Button variant="ghost" disabled={busy !== null}>
                    {t("keep")}
                  </Button>
                </DialogClose>
                <Button onClick={() => void accept()} disabled={busy !== null || !addressId}>
                  {busy === "accept" ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : null}
                  {due ? t("continuePay", { amount }) : t("confirmAccept")}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={declining} onOpenChange={(value) => busy === null && setDeclining(value)}>
        <DialogContent>
          <DialogTitle className="font-heading text-xl">{t("declineTitle")}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {t("declineText")}
          </DialogDescription>
          {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
          <label htmlFor="decline-reason" className="text-sm font-medium">
            {t("declineReason")}
          </label>
          <Textarea
            id="decline-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            maxLength={500}
          />
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost" disabled={busy !== null}>
                {t("keep")}
              </Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void decline()} disabled={busy !== null}>
              {busy === "decline" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {t("declineConfirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
