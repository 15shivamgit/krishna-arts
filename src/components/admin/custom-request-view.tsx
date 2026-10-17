"use client";

import { Loader2, MessageCircle, Send, StickyNote, Truck, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { budgetText } from "@/components/admin/custom-requests-list";
import { Field, fieldAria } from "@/components/admin/field";
import { adminErrorMessage, serverFields, type FieldErrors } from "@/components/admin/form-utils";
import { MoneyInput } from "@/components/admin/money-input";
import { CustomStatusBadge, PaymentBadge } from "@/components/admin/status-badge";
import { Timeline } from "@/components/admin/timeline";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import { formatINR, paiseToInput, rupeesToPaise } from "@/lib/money";
import {
  advanceAmount,
  canQuote,
  CUSTOM_ACTION_LABELS,
  CUSTOM_STATUS_LABELS,
  isCustomCancellable,
  nextCustomStatuses,
  type CustomStatus,
} from "@/lib/order-status";
import type { AdminCustomDetail } from "@/services/admin-custom-requests";

type DialogKind = "quote" | "ship" | "cancel" | "note" | null;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 md:p-5">
      <h2 className="text-base font-semibold text-secondary">{title}</h2>
      {children}
    </section>
  );
}

function day(iso: string | null): string {
  return iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "-";
}

export function CustomRequestView({
  initial,
  defaults,
}: {
  initial: AdminCustomDetail;
  defaults: { advancePercent: number; typicalDays: number };
}) {
  const router = useRouter();
  const toast = useToast();
  const [request, setRequest] = useState(initial);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [percent, setPercent] = useState("");
  const [days, setDays] = useState("");
  const [text, setText] = useState("");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [enlarged, setEnlarged] = useState<string | null>(null);

  // Fresh server data replaces the shown request, but never while a dialog is open.
  useEffect(() => {
    if (dialog === null) setRequest(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the server data changes
  }, [initial]);

  const next = nextCustomStatuses(request.status, request.fullyPaid);
  const blockedByPayment =
    nextCustomStatuses(request.status, true).includes("SHIPPED") && !request.fullyPaid;

  function open(kind: DialogKind) {
    setErrors({});
    setDialogError(null);
    setText(kind === "quote" ? (request.adminMessage ?? "") : "");
    setPrice(request.quotedPrice ? paiseToInput(request.quotedPrice) : "");
    setPercent(String(request.advancePercent ?? defaults.advancePercent));
    setDays(String(request.estimatedDays ?? defaults.typicalDays));
    setCourierName(request.courierName ?? "");
    setTrackingNumber(request.trackingNumber ?? "");
    setDialog(kind);
  }

  async function send(
    key: string,
    url: string,
    method: "PATCH" | "POST",
    body: unknown,
    success: string,
  ) {
    setBusy(key);
    const result = await apiRequest<AdminCustomDetail>(url, method, body);
    setBusy(null);
    if (!result.ok) {
      setErrors(serverFields(result.error));
      const message = adminErrorMessage(result.error);
      if (dialog) setDialogError(message);
      else toast.error(message);
      if (result.error.code === "CONFLICT") router.refresh();
      return;
    }
    setRequest(result.data);
    setDialog(null);
    toast.success(success);
    router.refresh();
  }

  function move(to: CustomStatus) {
    if (to === "SHIPPED") {
      open("ship");
      return;
    }
    void send(
      to,
      `/api/admin/custom-requests/${request.id}`,
      "PATCH",
      { from: request.status, to },
      `Moved to "${CUSTOM_STATUS_LABELS[to]}". The customer was emailed.`,
    );
  }

  const pricePaise = rupeesToPaise(price);
  const percentNumber = Number(percent);
  const advancePreview =
    pricePaise !== null &&
    Number.isInteger(percentNumber) &&
    percentNumber >= 0 &&
    percentNumber <= 100
      ? advanceAmount(pricePaise, percentNumber)
      : null;
  const phone = request.customerPhone?.replace(/\D/g, "") ?? "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <CustomStatusBadge status={request.status} />
        <span className="text-sm text-muted-foreground">Requested {day(request.createdAt)}</span>
      </div>

      <Panel title="What next">
        {request.status === "QUOTED" ? (
          <p className="text-sm text-muted-foreground">
            Waiting for the customer to accept and pay the advance. You can still change the quote.
          </p>
        ) : null}
        {blockedByPayment ? (
          <FormAlert tone="info">
            Balance of {formatINR(request.balanceDue)} not paid yet. Shipping unlocks once the
            customer pays it from their account.
          </FormAlert>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {canQuote(request.status) ? (
            <Button onClick={() => open("quote")}>
              <Send className="size-4" aria-hidden />
              {request.status === "QUOTED" ? "Edit quote" : "Send quote"}
            </Button>
          ) : null}
          {next.map((to, index) => (
            <Button
              key={to}
              variant={index === 0 ? "primary" : "outline"}
              disabled={busy !== null}
              onClick={() => move(to)}
            >
              {busy === to ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : to === "SHIPPED" ? (
                <Truck className="size-4" aria-hidden />
              ) : null}
              {CUSTOM_ACTION_LABELS[to]}
            </Button>
          ))}
          {isCustomCancellable(request.status) ? (
            <Button variant="ghost" className="text-destructive" onClick={() => open("cancel")}>
              <XCircle className="size-4" aria-hidden />
              Cancel request
            </Button>
          ) : null}
          <Button variant="ghost" onClick={() => open("note")}>
            <StickyNote className="size-4" aria-hidden />
            Add note
          </Button>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <div className="space-y-4">
          <Panel title="What the customer wants">
            <p className="whitespace-pre-line text-sm">{request.description}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Size</dt>
              <dd>{request.size ?? "-"}</dd>
              <dt className="text-muted-foreground">Colours</dt>
              <dd>{request.colors ?? "-"}</dd>
              <dt className="text-muted-foreground">Budget</dt>
              <dd>{budgetText(request)}</dd>
              <dt className="text-muted-foreground">Needed by</dt>
              <dd>{day(request.neededBy)}</dd>
            </dl>
            {request.images.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {request.images.map((url, index) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setEnlarged(url)}
                    className="rounded-media focus-visible:outline focus-visible:outline-2"
                    aria-label={`Enlarge reference photo ${index + 1}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- customer upload of any host */}
                    <img
                      src={url}
                      alt=""
                      className="size-24 rounded-media border border-border object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </Panel>

          {request.quotedPrice !== null ? (
            <Panel title="Quote and payments">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Price</dt>
                <dd className="tabular-nums">{formatINR(request.quotedPrice)}</dd>
                <dt className="text-muted-foreground">Advance</dt>
                <dd className="tabular-nums">
                  {request.advancePercent}% (
                  {formatINR(advanceAmount(request.quotedPrice, request.advancePercent ?? 0))})
                </dd>
                <dt className="text-muted-foreground">Time needed</dt>
                <dd>{request.estimatedDays} days</dd>
                <dt className="text-muted-foreground">Paid so far</dt>
                <dd className="tabular-nums">{formatINR(request.paid)}</dd>
                <dt className="text-muted-foreground">Balance due</dt>
                <dd className="font-semibold tabular-nums">{formatINR(request.balanceDue)}</dd>
              </dl>
              {request.adminMessage ? (
                <p className="rounded-btn bg-surface-muted p-2 text-sm">{request.adminMessage}</p>
              ) : null}
              {request.payments.length > 0 ? (
                <ul className="space-y-1 text-sm">
                  {request.payments.map((payment) => (
                    <li key={payment.id} className="flex flex-wrap items-center gap-2">
                      <span className="capitalize">{payment.kind.toLowerCase()}</span>
                      <span className="tabular-nums">{formatINR(payment.amount)}</span>
                      <PaymentBadge status={payment.status} />
                      {payment.razorpayPaymentId ? (
                        <a
                          href={`https://dashboard.razorpay.com/app/payments/${payment.razorpayPaymentId}`}
                          target="_blank"
                          rel="noopener"
                          className="font-mono text-xs text-muted-foreground hover:underline"
                        >
                          {payment.razorpayPaymentId}
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Panel>
          ) : null}

          <Panel title="History">
            <Timeline
              entries={request.history.map((entry) => ({
                id: entry.id,
                title:
                  entry.fromStatus === entry.toStatus
                    ? "Note"
                    : CUSTOM_STATUS_LABELS[entry.toStatus],
                note: entry.note,
                internal: entry.internal,
                by: entry.by,
                createdAt: entry.createdAt,
              }))}
            />
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Customer">
            <p className="text-sm">
              <span className="font-medium">{request.customerName}</span>
              <br />
              <a
                href={`mailto:${request.customerEmail}`}
                className="break-all text-muted-foreground hover:underline"
              >
                {request.customerEmail}
              </a>
              {request.customerPhone ? (
                <>
                  <br />
                  <a
                    href={`tel:${request.customerPhone}`}
                    className="text-muted-foreground hover:underline"
                  >
                    {request.customerPhone}
                  </a>
                </>
              ) : null}
            </p>
            {phone.length >= 10 ? (
              <Button asChild size="sm" variant="outline">
                <a
                  href={`https://wa.me/${phone}?text=${encodeURIComponent(`Namaste ${request.customerName}, about your custom painting ${request.requestNumber}: `)}`}
                  target="_blank"
                  rel="noopener"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  WhatsApp
                </a>
              </Button>
            ) : null}
          </Panel>
          <Panel title="Deliver to">
            {request.address ? (
              <address className="text-sm not-italic">
                <span className="font-medium">{request.address.fullName}</span>
                <br />
                {request.address.line1}
                {request.address.line2 ? `, ${request.address.line2}` : ""}
                <br />
                {request.address.city}, {request.address.state} {request.address.pincode}
                {request.address.country !== "IN" ? ` (${request.address.country})` : ""}
                <br />
                {request.address.phone}
              </address>
            ) : (
              <p className="text-sm text-muted-foreground">
                The customer chooses the address when they accept the quote.
              </p>
            )}
          </Panel>
          {request.courierName || request.trackingNumber ? (
            <Panel title="Courier">
              <p className="text-sm">
                {request.courierName ?? "-"}
                <br />
                <span className="font-mono">{request.trackingNumber ?? "-"}</span>
              </p>
            </Panel>
          ) : null}
          {request.declineReason || request.cancelReason ? (
            <Panel title={request.status === "DECLINED" ? "Declined" : "Cancelled"}>
              <p className="text-sm">{request.declineReason ?? request.cancelReason}</p>
            </Panel>
          ) : null}
          <Link
            href="/admin/custom-requests"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:underline"
          >
            Back to all requests
          </Link>
        </div>
      </div>

      <Dialog open={enlarged !== null} onOpenChange={(value) => !value && setEnlarged(null)}>
        <DialogContent className="max-w-3xl">
          <DialogTitle className="sr-only">Reference photo</DialogTitle>
          <DialogDescription className="sr-only">Photo sent by the customer</DialogDescription>
          {enlarged ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- customer upload of any host */}
              <img
                src={enlarged}
                alt="Reference from the customer"
                className="max-h-[70vh] w-full rounded-media object-contain"
              />
              <div className="flex justify-end gap-2">
                <Button asChild variant="outline">
                  <a href={enlarged} download target="_blank" rel="noopener">
                    Download
                  </a>
                </Button>
                <DialogClose asChild>
                  <Button variant="ghost">Close</Button>
                </DialogClose>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={dialog !== null} onOpenChange={(value) => !busy && !value && setDialog(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {dialog === "quote" ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void send(
                  "quote",
                  `/api/admin/custom-requests/${request.id}/quote`,
                  "POST",
                  {
                    quotedPrice: pricePaise ?? undefined,
                    advancePercent: percent.trim() === "" ? undefined : Number(percent),
                    estimatedDays: days.trim() === "" ? undefined : Number(days),
                    message: text,
                  },
                  request.status === "QUOTED"
                    ? "Quote updated and emailed again."
                    : "Quote sent to the customer by email.",
                );
              }}
            >
              <DialogTitle className="font-heading text-xl">
                {request.status === "QUOTED" ? "Edit quote" : "Send quote"}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                The customer gets an email and can accept by paying the advance. Budget:{" "}
                {budgetText(request)}.
              </DialogDescription>
              {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
              <Field name="quotedPrice" label="Price (₹)" error={errors.quotedPrice}>
                <MoneyInput
                  {...fieldAria("quotedPrice", errors.quotedPrice)}
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field name="advancePercent" label="Advance (%)" error={errors.advancePercent}>
                  <Input
                    {...fieldAria("advancePercent", errors.advancePercent)}
                    inputMode="numeric"
                    value={percent}
                    onChange={(event) => setPercent(event.target.value)}
                  />
                </Field>
                <Field name="estimatedDays" label="Days needed" error={errors.estimatedDays}>
                  <Input
                    {...fieldAria("estimatedDays", errors.estimatedDays)}
                    inputMode="numeric"
                    value={days}
                    onChange={(event) => setDays(event.target.value)}
                  />
                </Field>
              </div>
              {advancePreview !== null ? (
                <p className="text-sm">
                  Customer pays <strong>{formatINR(advancePreview)}</strong> now and{" "}
                  <strong>{formatINR((pricePaise ?? 0) - advancePreview)}</strong> when the painting
                  is ready.
                </p>
              ) : null}
              <Field
                name="message"
                label="Message to the customer (optional)"
                error={errors.message}
              >
                <Textarea
                  {...fieldAria("message", errors.message)}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={4}
                  maxLength={2000}
                />
              </Field>
              <DialogButtons
                busy={busy !== null}
                label={request.status === "QUOTED" ? "Update quote" : "Send quote"}
              />
            </form>
          ) : null}

          {dialog === "ship" ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void send(
                  "SHIPPED",
                  `/api/admin/custom-requests/${request.id}`,
                  "PATCH",
                  { from: request.status, to: "SHIPPED", courierName, trackingNumber },
                  "Marked as shipped. The customer got the tracking number by email.",
                );
              }}
            >
              <DialogTitle className="font-heading text-xl">Mark as shipped</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                The customer gets an email with these details.
              </DialogDescription>
              {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
              <Field name="courierName" label="Courier name" error={errors.courierName}>
                <Input
                  {...fieldAria("courierName", errors.courierName)}
                  value={courierName}
                  onChange={(event) => setCourierName(event.target.value)}
                  maxLength={100}
                />
              </Field>
              <Field name="trackingNumber" label="Tracking number" error={errors.trackingNumber}>
                <Input
                  {...fieldAria("trackingNumber", errors.trackingNumber)}
                  value={trackingNumber}
                  onChange={(event) => setTrackingNumber(event.target.value)}
                  maxLength={100}
                />
              </Field>
              <DialogButtons busy={busy !== null} label="Mark as shipped" />
            </form>
          ) : null}

          {dialog === "cancel" || dialog === "note" ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (dialog === "cancel") {
                  void send(
                    "cancel",
                    `/api/admin/custom-requests/${request.id}/cancel`,
                    "POST",
                    { from: request.status, reason: text },
                    request.paid > 0
                      ? "Request cancelled. Refund the payment in Razorpay."
                      : "Request cancelled.",
                  );
                } else {
                  void send(
                    "note",
                    `/api/admin/custom-requests/${request.id}`,
                    "PATCH",
                    { note: text },
                    "Note added.",
                  );
                }
              }}
            >
              <DialogTitle className="font-heading text-xl">
                {dialog === "cancel" ? "Cancel this request?" : "Add an internal note"}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {dialog === "cancel"
                  ? `The customer is emailed the reason.${request.paid > 0 ? ` They paid ${formatINR(request.paid)}: refund it in the Razorpay dashboard.` : ""}`
                  : "Only admins see notes."}
              </DialogDescription>
              {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
              <Field
                name={dialog === "cancel" ? "reason" : "note"}
                label={dialog === "cancel" ? "Reason (the customer sees this)" : "Note"}
                error={errors.reason ?? errors.note}
              >
                <Textarea
                  {...fieldAria(
                    dialog === "cancel" ? "reason" : "note",
                    errors.reason ?? errors.note,
                  )}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={3}
                  maxLength={480}
                />
              </Field>
              <DialogButtons
                busy={busy !== null}
                label={dialog === "cancel" ? "Cancel request" : "Add note"}
                destructive={dialog === "cancel"}
              />
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DialogButtons({
  busy,
  label,
  destructive,
}: {
  busy: boolean;
  label: string;
  destructive?: boolean;
}) {
  return (
    <div className="flex justify-end gap-2">
      <DialogClose asChild>
        <Button type="button" variant="ghost" disabled={busy}>
          Back
        </Button>
      </DialogClose>
      <Button type="submit" variant={destructive ? "destructive" : "primary"} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {label}
      </Button>
    </div>
  );
}
