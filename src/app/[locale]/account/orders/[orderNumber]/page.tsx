import { ArrowLeft, Download, FileBadge, Lock, MessageCircle } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CancelOrderButton, CopyText } from "@/components/account/order-actions";
import { OrderProgress, OrderStatusChip } from "@/components/account/order-status-badge";
import { ReviewForm } from "@/components/account/review-form";
import { StoreImage } from "@/components/storefront/store-image";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { countryName } from "@/lib/countries";
import { formatINR } from "@/lib/money";
import type { OrderStatus } from "@/lib/order-status";
import { requireUserPage } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { whatsappHref } from "@/lib/whatsapp";
import { getCustomerOrder } from "@/services/customer-orders";
import { myReviews } from "@/services/reviews";

type Props = { params: Promise<{ locale: string; orderNumber: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale, orderNumber } = await params;
  const t = await getTranslations({ locale, namespace: "orders" });
  return { title: t("order", { number: orderNumber }) };
}

const STATUSES: OrderStatus[] = [
  "PENDING",
  "PLACED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

// One order (07-pages.md, Account): progress, courier and tracking, paintings with the
// certificate after delivery, invoice, cancel before packing. Another customer's order is a 404.
export default async function OrderPage({ params }: Props) {
  const { locale, orderNumber } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, `/account/orders/${orderNumber}`);
  const order = await getCustomerOrder(user.id, orderNumber);
  if (!order) notFound();
  const delivered = order.status === "DELIVERED";
  const [t, tc, settings, reviews] = await Promise.all([
    getTranslations("orders"),
    getTranslations("checkout"),
    getSettings(),
    // Buyers review a painting once it is delivered (owner request 2026-10-18).
    delivered
      ? myReviews(
          user.id,
          order.lines.map((line) => line.paintingId),
        )
      : ({} as Awaited<ReturnType<typeof myReviews>>),
  ]);

  const labels = Object.fromEntries(STATUSES.map((status) => [status, t(status)])) as Record<
    OrderStatus,
    string
  >;
  const fmt = (iso: string, withTime = false) =>
    new Date(iso).toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", {
      day: "numeric",
      month: "short",
      ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
      timeZone: "Asia/Kolkata",
    });
  const dates: Partial<Record<OrderStatus, string>> = {};
  for (const entry of order.timeline) dates[entry.status] = fmt(entry.at);
  const paid = order.paymentStatus === "PAID" || order.paymentStatus === "REFUNDED";
  const a = order.address;
  const help = whatsappHref(
    settings["site.whatsappNumber"],
    t("whatsappMessage", { number: order.orderNumber }),
  );

  return (
    <section className="space-y-5">
      <Link
        href="/account/orders"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl text-secondary md:text-2xl">
          {t("order", { number: order.orderNumber })}
        </h2>
        <OrderStatusChip
          status={order.status}
          label={
            order.paymentStatus === "REFUNDED"
              ? `${labels[order.status]} · ${t("refunded")}`
              : labels[order.status]
          }
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {t("placedOn", { date: fmt(order.createdAt, true) })}
      </p>

      {order.canPay && order.payBy ? (
        <div className="space-y-3 rounded-card border border-highlight bg-surface-muted p-4">
          <p className="text-sm">{t("payBy", { time: fmt(order.payBy, true) })}</p>
          <Link href="/checkout" className={buttonVariants()}>
            <Lock className="size-4" aria-hidden />
            {t("payNow")}
          </Link>
        </div>
      ) : null}

      {order.status === "CANCELLED" ? (
        <div className="rounded-card border border-destructive/40 bg-surface p-4 text-sm">
          <p className="font-medium">{t("cancelledNote")}</p>
          {order.cancelReason ? (
            <p className="text-muted-foreground">{order.cancelReason}</p>
          ) : null}
          {order.paymentStatus === "PAID" ? <p className="mt-1">{t("refundNote")}</p> : null}
        </div>
      ) : order.status !== "PENDING" ? (
        <div className="rounded-card border border-border bg-surface p-4">
          <OrderProgress
            status={order.status}
            labels={labels}
            dates={dates}
            title={t("progress")}
          />
        </div>
      ) : null}

      {order.trackingNumber || order.courierName ? (
        <div className="space-y-2 rounded-card border border-border bg-surface p-4">
          <h3 className="font-sans text-base font-semibold">{t("tracking")}</h3>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{t("courier")}</dt>
            <dd>{order.courierName ?? "-"}</dd>
            <dt className="text-muted-foreground">{t("trackingNumber")}</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="break-all font-mono">{order.trackingNumber ?? "-"}</span>
              {order.trackingNumber ? <CopyText text={order.trackingNumber} /> : null}
            </dd>
          </dl>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr] [&>*]:min-w-0">
        <div className="space-y-3 rounded-card border border-border bg-surface p-4">
          <h3 className="font-sans text-base font-semibold">{t("paintings")}</h3>
          <ul className="divide-y divide-border">
            {order.lines.map((line) => (
              <li key={line.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <Link
                  href={`/shop/${line.slug}`}
                  aria-label={line.title}
                  className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-media border border-border bg-surface-muted"
                >
                  <StoreImage src={line.image} alt="" sizes="64px" />
                </Link>
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="font-medium">{line.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {line.size} · {line.material}
                  </p>
                  <p className="tabular-nums">
                    {line.quantity} × {formatINR(line.unitPrice)}
                  </p>
                  {line.certificateNumber ? (
                    <a
                      href={`/api/orders/${order.orderNumber}/certificate/${line.id}`}
                      className={buttonVariants({
                        size: "sm",
                        variant: "outline",
                        className: "h-auto min-h-9 max-w-full !whitespace-normal py-1 text-left",
                      })}
                    >
                      <FileBadge className="size-4 shrink-0" aria-hidden />
                      {t("certificate")} ({line.certificateNumber})
                    </a>
                  ) : order.status !== "CANCELLED" ? (
                    <p className="text-xs text-muted-foreground">{t("certificateSoon")}</p>
                  ) : null}
                  {delivered ? (
                    <ReviewForm
                      orderItemId={line.id}
                      title={line.title}
                      review={reviews[line.paintingId] ?? null}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t("subtotal")}</dt>
              <dd className="tabular-nums">{formatINR(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">
                {t("shipping")} ({tc(order.zone as "BIHAR")})
              </dt>
              <dd className="tabular-nums">{formatINR(order.shippingCharge)}</dd>
            </div>
            {order.discount > 0 ? (
              <div className="flex justify-between text-success">
                <dt>{tc("coupon.discount", { code: order.couponCode ?? "" })}</dt>
                <dd className="tabular-nums">−{formatINR(order.discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between text-base font-semibold">
              <dt>{t("total")}</dt>
              <dd className="tabular-nums">{formatINR(order.total)}</dd>
            </div>
          </dl>
        </div>

        <div className="space-y-4">
          <div className="rounded-card border border-border bg-surface p-4 text-sm">
            <h3 className="mb-2 font-sans text-base font-semibold">{t("deliverTo")}</h3>
            <address className="not-italic text-muted-foreground">
              <span className="text-foreground">{a.fullName}</span>
              <br />
              {a.line1}
              {a.line2 ? `, ${a.line2}` : ""}
              <br />
              {a.city}, {a.state} {a.pincode}
              <br />
              {countryName(a.country, locale)}
              <br />
              {a.phone}
            </address>
          </div>

          <div className="flex flex-wrap gap-2">
            {paid ? (
              <a
                href={`/api/orders/${order.orderNumber}/invoice`}
                className={buttonVariants({ variant: "outline" })}
              >
                <Download className="size-4" aria-hidden />
                {t("invoice")}
              </a>
            ) : null}
            {order.canCancel ? <CancelOrderButton orderNumber={order.orderNumber} /> : null}
          </div>
          {order.status === "PACKED" || order.status === "SHIPPED" ? (
            <p className="text-xs text-muted-foreground">{t("cantCancel")}</p>
          ) : null}

          <div className="rounded-card border border-border bg-surface-muted p-4 text-sm">
            <p className="mb-2 font-medium">{t("help")}</p>
            {help ? (
              <a
                href={help}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "sm", className: "bg-success hover:opacity-90" })}
              >
                <MessageCircle className="size-4" aria-hidden />
                WhatsApp
              </a>
            ) : (
              <Link href="/contact" className={buttonVariants({ size: "sm", variant: "outline" })}>
                {t("contact")}
              </Link>
            )}
          </div>
        </div>
      </div>

      {order.timeline.length > 0 ? (
        <details className="rounded-card border border-border bg-surface p-4 text-sm">
          <summary className="cursor-pointer font-medium">{t("history")}</summary>
          <ol className="mt-3 space-y-2 border-l-2 border-border pl-4">
            {[...order.timeline].reverse().map((entry, index) => (
              <li key={index}>
                <span className="font-medium">{labels[entry.status]}</span>{" "}
                <span className="text-xs text-muted-foreground">{fmt(entry.at, true)}</span>
                {entry.note ? <p className="text-muted-foreground">{entry.note}</p> : null}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </section>
  );
}
