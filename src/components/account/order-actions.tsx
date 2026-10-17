"use client";

import { Check, Copy, Loader2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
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
import { apiRequest } from "@/lib/client-api";

/** "Cancel order" with a confirmation that says what happens (07-pages.md, Account). */
export function CancelOrderButton({ orderNumber }: { orderNumber: string }) {
  const t = useTranslations("orders");
  const { apiError } = useErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    const result = await apiRequest(
      `/api/orders/${orderNumber}/cancel`,
      "POST",
      reason.trim() ? { reason: reason.trim() } : {},
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.code === "CONFLICT" ? result.error.message : apiError(result.error));
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="ghost" className="text-destructive" onClick={() => setOpen(true)}>
        <XCircle className="size-4" aria-hidden />
        {t("cancel")}
      </Button>
      <Dialog open={open} onOpenChange={(value) => !busy && setOpen(value)}>
        <DialogContent>
          <DialogTitle className="font-heading text-xl">{t("cancelTitle")}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {t("cancelText")}
          </DialogDescription>
          {error ? <FormAlert tone="error">{error}</FormAlert> : null}
          <label htmlFor="cancel-reason" className="text-sm font-medium">
            {t("cancelReason")}
          </label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            maxLength={200}
          />
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost" disabled={busy}>
                {t("keep")}
              </Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void confirm()} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {t("cancelConfirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Copies the tracking number for pasting into the courier's website. */
export function CopyText({ text }: { text: string }) {
  const t = useTranslations("orders");
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        })
      }
      className="inline-flex min-h-9 items-center gap-1 rounded-btn border border-border px-2 text-xs hover:bg-surface-muted"
    >
      {copied ? (
        <Check className="size-3.5 text-success" aria-hidden />
      ) : (
        <Copy className="size-3.5" aria-hidden />
      )}
      {copied ? t("copied") : t("copy")}
    </button>
  );
}
