"use client";

import {
  ExternalLink,
  FileBadge,
  FileText,
  Loader2,
  MessageCircle,
  Package,
  StickyNote,
  Truck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CopyButton } from "@/components/admin/copy-button";
import { Field, fieldAria } from "@/components/admin/field";
import { adminErrorMessage, serverFields, type FieldErrors } from "@/components/admin/form-utils";
import { ZONE_LABELS } from "@/components/admin/orders-list";
import { OrderStatusBadge, PaymentBadge } from "@/components/admin/status-badge";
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
import { countryName } from "@/lib/countries";
import { formatINR } from "@/lib/money";
import {
  isOrderCancellable,
  nextOrderStatuses,
  ORDER_ACTION_LABELS,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/order-status";
import type { AdminOrderDetail } from "@/services/admin-orders";

type DialogKind = "ship" | "cancel" | "refund" | "note" | "courier" | null;

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function addressText(order: AdminOrderDetail): string {
  const a = order.address;
  return [
    a.fullName,
    a.line1,
    a.line2,
    `${a.city}, ${a.state} ${a.pincode}`,
    countryName(a.country, "en"),
    `Phone: ${a.phone}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function Panel({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-secondary">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function OrderView({ initial }: { initial: AdminOrderDetail }) {
  const router = useRouter();
  const toast = useToast();
  const [order, setOrder] = useState(initial);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [courierName, setCourierName] = useState(initial.courierName ?? "");
  const [trackingNumber, setTrackingNumber] = useState(initial.trackingNumber ?? "");
  const [text, setText] = useState("");

  // Fresh server data (after router.refresh, e.g. another admin's change) replaces the shown
  // order, but never while a dialog is open: the admin's typing must not disappear.
  useEffect(() => {
    if (dialog === null) setOrder(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the server data changes
  }, [initial]);

  const next = nextOrderStatuses(order.status);

  function open(kind: DialogKind) {
    setErrors({});
    setDialogError(null);
    setText("");
    setCourierName(order.courierName ?? "");
    setTrackingNumber(order.trackingNumber ?? "");
    setDialog(kind);
  }

  async function send(
    key: string,
    url: string,
    method: "PATCH" | "POST",
    body: unknown,
    success: string,
  ): Promise<boolean> {
    setBusy(key);
    const result = await apiRequest<AdminOrderDetail & { refundNeeded?: boolean }>(
      url,
      method,
      body,
    );
    setBusy(null);
    if (!result.ok) {
      const fields = serverFields(result.error);
      setErrors(fields);
      const message = adminErrorMessage(result.error);
      if (dialog) setDialogError(message);
      else toast.error(message);
      // Someone else changed the order: show the latest state so the admin sees what happened.
      if (result.error.code === "CONFLICT") router.refresh();
      return false;
    }
    setOrder(result.data);
    setDialog(null);
    toast.success(success);
    router.refresh();
    return true;
  }

  function move(to: OrderStatus) {
    if (to === "SHIPPED") {
      open("ship");
      return;
    }
    void send(
      to,
      `/api/admin/orders/${order.id}`,
      "PATCH",
      { from: order.status, to },
      `Order marked as ${ORDER_STATUS_LABELS[to].toLowerCase()}. The customer was emailed.`,
    );
  }

  const delivered = order.status === "DELIVERED";
  const canRefund = order.status === "CANCELLED" && order.paymentStatus === "PAID";
  const whatsapp = order.address.phone.replace(/\D/g, "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <OrderStatusBadge status={order.status} />
        <PaymentBadge status={order.paymentStatus} />
        <span className="text-sm text-muted-foreground">
          {when(order.createdAt)} · {ZONE_LABELS[order.zone]}
        </span>
      </div>

      {/* Main actions first: on a phone this is what the owner came for. */}
      <Panel title="What next">
        {order.status === "PENDING" ? (
          <p className="text-sm text-muted-foreground">
            The customer has not paid yet. Unpaid orders cancel themselves after 30 minutes; there
            is nothing to do.
          </p>
        ) : null}
        {canRefund ? (
          <FormAlert tone="info">
            This order was paid and then cancelled. Refund the money in the Razorpay dashboard, then
            press &quot;Mark refunded&quot;.
          </FormAlert>
        ) : null}
        <div className="flex flex-wrap gap-2">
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
              ) : (
                <Package className="size-4" aria-hidden />
              )}
              {ORDER_ACTION_LABELS[to]}
            </Button>
          ))}
          {canRefund ? <Button onClick={() => open("refund")}>Mark refunded</Button> : null}
          {isOrderCancellable(order.status) ? (
            <Button variant="ghost" className="text-destructive" onClick={() => open("cancel")}>
              <XCircle className="size-4" aria-hidden />
              Cancel order
            </Button>
          ) : null}
          <Button variant="ghost" onClick={() => open("note")}>
            <StickyNote className="size-4" aria-hidden />
            Add note
          </Button>
        </div>
        {next.length > 1 ? (
          <p className="text-xs text-muted-foreground">
            You can skip a step, for example mark as shipped without marking packed first. Steps
            never go back.
          </p>
        ) : null}
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <div className="space-y-4">
          <Panel
            title={`Paintings (${order.lines.length})`}
            actions={
              <div className="flex flex-wrap gap-2">
                {order.paymentStatus !== "PENDING" && order.paymentStatus !== "FAILED" ? (
                  <Button asChild size="sm" variant="outline">
                    <a
                      href={`/api/admin/orders/${order.id}/invoice`}
                      target="_blank"
                      rel="noopener"
                    >
                      <FileText className="size-4" aria-hidden />
                      Invoice
                    </a>
                  </Button>
                ) : null}
                <Button asChild size="sm" variant="outline">
                  <a
                    href={`/api/admin/orders/${order.id}/packing-slip`}
                    target="_blank"
                    rel="noopener"
                  >
                    <Package className="size-4" aria-hidden />
                    Packing slip
                  </a>
                </Button>
              </div>
            }
          >
            <ul className="divide-y divide-border">
              {order.lines.map((line) => (
                <li key={line.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  {line.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- snapshot of any host
                    <img
                      src={line.image}
                      alt=""
                      className="size-16 shrink-0 rounded-media border border-border object-cover"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium">{line.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {line.size} · {line.material}
                    </p>
                    <p className="text-sm tabular-nums">
                      {line.quantity} × {formatINR(line.unitPrice)}
                    </p>
                    {delivered && line.certificateNumber ? (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="h-auto min-h-9 whitespace-normal py-1 text-left"
                      >
                        <a
                          href={`/api/admin/orders/${order.id}/certificate/${line.id}`}
                          target="_blank"
                          rel="noopener"
                        >
                          <FileBadge className="size-4" aria-hidden />
                          Certificate {line.certificateNumber}
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t border-border pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatINR(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping ({ZONE_LABELS[order.zone]})</dt>
                <dd className="tabular-nums">{formatINR(order.shippingCharge)}</dd>
              </div>
              {order.discount > 0 ? (
                <div className="flex justify-between text-success">
                  <dt>Coupon {order.couponCode}</dt>
                  <dd className="tabular-nums">−{formatINR(order.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatINR(order.total)}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="History">
            <Timeline
              entries={order.history.map((entry) => ({
                id: entry.id,
                title:
                  entry.fromStatus === entry.toStatus
                    ? "Note"
                    : ORDER_STATUS_LABELS[entry.toStatus],
                note: entry.note,
                internal: entry.internal,
                by: entry.by,
                createdAt: entry.createdAt,
              }))}
            />
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel
            title="Deliver to"
            actions={<CopyButton text={addressText(order)} label="Copy address" />}
          >
            <p className="whitespace-pre-line text-sm">{addressText(order)}</p>
            {order.customerNote ? (
              <p className="rounded-btn bg-surface-muted p-2 text-sm">
                <span className="font-medium">Customer note:</span> {order.customerNote}
              </p>
            ) : null}
          </Panel>

          <Panel title="Customer">
            <p className="text-sm">
              <Link
                href={`/admin/customers/${order.userId}`}
                className="font-medium underline-offset-2 hover:underline"
              >
                {order.customerName}
              </Link>
              <br />
              <a
                href={`mailto:${order.customerEmail}`}
                className="break-all text-muted-foreground hover:underline"
              >
                {order.customerEmail}
              </a>
            </p>
            {whatsapp.length >= 10 ? (
              <Button asChild size="sm" variant="outline">
                <a
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Namaste ${order.address.fullName}, about your Krishna Arts order ${order.orderNumber}: `)}`}
                  target="_blank"
                  rel="noopener"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  WhatsApp
                </a>
              </Button>
            ) : null}
          </Panel>

          {order.courierName || order.trackingNumber || order.status === "SHIPPED" || delivered ? (
            <Panel
              title="Courier"
              actions={
                <Button size="sm" variant="ghost" onClick={() => open("courier")}>
                  Edit
                </Button>
              }
            >
              <p className="text-sm">
                {order.courierName ?? "-"}
                <br />
                <span className="font-mono">{order.trackingNumber ?? "-"}</span>
              </p>
            </Panel>
          ) : null}

          <Panel title="Payment">
            {order.payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payment yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums">{formatINR(payment.amount)}</span>
                      <PaymentBadge status={payment.status} />
                    </div>
                    {payment.razorpayPaymentId ? (
                      <a
                        href={`https://dashboard.razorpay.com/app/payments/${payment.razorpayPaymentId}`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center gap-1 break-all font-mono text-xs text-muted-foreground hover:underline"
                      >
                        {payment.razorpayPaymentId}
                        <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ) : null}
                    {payment.failureReason ? (
                      <p className="text-xs text-destructive">{payment.failureReason}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {order.cancelReason ? (
              <p className="text-sm">
                <span className="font-medium">Cancelled:</span> {order.cancelReason}
              </p>
            ) : null}
          </Panel>
        </div>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(value) => !busy && !value && setDialog(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {dialog === "ship" || dialog === "courier" ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (dialog === "ship") {
                  void send(
                    "SHIPPED",
                    `/api/admin/orders/${order.id}`,
                    "PATCH",
                    { from: order.status, to: "SHIPPED", courierName, trackingNumber },
                    "Order marked as shipped. The customer got the tracking number by email.",
                  );
                } else {
                  void send(
                    "courier",
                    `/api/admin/orders/${order.id}`,
                    "PATCH",
                    { courierName, trackingNumber },
                    "Courier details saved.",
                  );
                }
              }}
            >
              <DialogTitle className="font-heading text-xl">
                {dialog === "ship" ? "Mark as shipped" : "Courier details"}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {dialog === "ship"
                  ? "The customer gets an email with the courier name and tracking number."
                  : "Fix a wrong courier name or tracking number. The customer is not emailed again."}
              </DialogDescription>
              {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
              <Field name="courierName" label="Courier name" error={errors.courierName}>
                <Input
                  {...fieldAria("courierName", errors.courierName)}
                  value={courierName}
                  onChange={(event) => setCourierName(event.target.value)}
                  placeholder="India Post, DTDC, Delhivery..."
                  maxLength={100}
                />
              </Field>
              <Field name="trackingNumber" label="Tracking number" error={errors.trackingNumber}>
                <Input
                  {...fieldAria("trackingNumber", errors.trackingNumber)}
                  value={trackingNumber}
                  onChange={(event) => setTrackingNumber(event.target.value)}
                  maxLength={100}
                  autoCapitalize="characters"
                />
              </Field>
              <DialogButtons
                busy={busy !== null}
                label={dialog === "ship" ? "Mark as shipped" : "Save"}
              />
            </form>
          ) : null}

          {dialog === "cancel" ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void send(
                  "cancel",
                  `/api/admin/orders/${order.id}/cancel`,
                  "POST",
                  { from: order.status, reason: text },
                  order.paymentStatus === "PAID"
                    ? "Order cancelled. Now refund it in Razorpay, then press Mark refunded."
                    : "Order cancelled.",
                );
              }}
            >
              <DialogTitle className="font-heading text-xl">Cancel this order?</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                The paintings go back on sale on the website and the customer is emailed the reason.
                {order.paymentStatus === "PAID"
                  ? " The customer has paid: refund the money in the Razorpay dashboard afterwards."
                  : ""}
              </DialogDescription>
              {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
              <Field name="reason" label="Reason (the customer sees this)" error={errors.reason}>
                <Textarea
                  {...fieldAria("reason", errors.reason)}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={3}
                  maxLength={255}
                />
              </Field>
              <DialogButtons busy={busy !== null} label="Cancel order" destructive />
            </form>
          ) : null}

          {dialog === "refund" || dialog === "note" ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (dialog === "refund") {
                  void send(
                    "refund",
                    `/api/admin/orders/${order.id}/mark-refunded`,
                    "POST",
                    { note: text },
                    "Marked as refunded.",
                  );
                } else {
                  void send(
                    "note",
                    `/api/admin/orders/${order.id}`,
                    "PATCH",
                    { note: text },
                    "Note added.",
                  );
                }
              }}
            >
              <DialogTitle className="font-heading text-xl">
                {dialog === "refund" ? "Mark refunded" : "Add an internal note"}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {dialog === "refund"
                  ? "Only after you refunded the money in the Razorpay dashboard. The customer is not emailed."
                  : "Only admins see notes. Customers never do."}
              </DialogDescription>
              {dialogError ? <FormAlert tone="error">{dialogError}</FormAlert> : null}
              <Field
                name="note"
                label={dialog === "refund" ? "Note (optional), e.g. refund id" : "Note"}
                error={errors.note}
              >
                <Textarea
                  {...fieldAria("note", errors.note)}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={3}
                  maxLength={480}
                />
              </Field>
              <DialogButtons
                busy={busy !== null}
                label={dialog === "refund" ? "Mark refunded" : "Add note"}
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
