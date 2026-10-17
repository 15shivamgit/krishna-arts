import { ArrowLeft, MessageCircle } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CopyText } from "@/components/account/order-actions";
import { CustomProgress, CustomStatusChip } from "@/components/account/order-status-badge";
import { CustomRequestActions } from "@/components/custom/custom-request-actions";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { countryName } from "@/lib/countries";
import { formatINR } from "@/lib/money";
import type { CustomStatus } from "@/lib/order-status";
import { requireUserPage } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { whatsappHref } from "@/lib/whatsapp";
import { listAddresses } from "@/services/addresses";
import { getCustomerRequest } from "@/services/custom-requests";

type Props = { params: Promise<{ locale: string; requestNumber: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale, requestNumber } = await params;
  const t = await getTranslations({ locale, namespace: "custom" });
  return { title: t("request", { number: requestNumber }) };
}

const STATUSES: CustomStatus[] = [
  "REQUESTED",
  "QUOTED",
  "ACCEPTED",
  "DECLINED",
  "IN_PROGRESS",
  "READY",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];
const WORK: CustomStatus[] = ["ACCEPTED", "IN_PROGRESS", "READY", "SHIPPED", "DELIVERED"];

function thumb(url: string): string {
  return url.includes("/image/upload/")
    ? url.replace("/image/upload/", "/image/upload/c_fill,w_240,h_240,q_auto,f_auto/")
    : url;
}

// One custom request (07-pages.md, Account): the idea, the quote with the artists' message,
// accept/decline, payments (advance, balance), progress, tracking and history. Another
// customer's request is a 404.
export default async function CustomRequestPage({ params }: Props) {
  const { locale, requestNumber } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, `/account/custom-requests/${requestNumber}`);
  const request = await getCustomerRequest(user.id, requestNumber);
  if (!request) notFound();
  const [t, settings, addresses] = await Promise.all([
    getTranslations("custom"),
    getSettings(),
    request.canRespond ? listAddresses(user.id) : Promise.resolve([]),
  ]);

  const labels = Object.fromEntries(STATUSES.map((status) => [status, t(status)])) as Record<
    CustomStatus,
    string
  >;
  const fmt = (iso: string, withTime = false) =>
    new Date(iso).toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", {
      day: "numeric",
      month: "short",
      ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
      timeZone: "Asia/Kolkata",
    });
  const dates: Partial<Record<CustomStatus, string>> = {};
  for (const entry of request.timeline) dates[entry.status] = fmt(entry.at);
  const help = whatsappHref(
    settings["site.whatsappNumber"],
    t("whatsappMessage", { number: request.requestNumber }),
  );
  const q = request.quote;
  const a = request.address;
  const closed = request.status === "DECLINED" || request.status === "CANCELLED";
  const budget =
    request.budgetMin && request.budgetMax
      ? `${formatINR(request.budgetMin)} – ${formatINR(request.budgetMax)}`
      : request.budgetMin
        ? `${formatINR(request.budgetMin)}+`
        : request.budgetMax
          ? `≤ ${formatINR(request.budgetMax)}`
          : null;
  const facts = [
    { label: t("sizeLabel"), value: request.size },
    { label: t("colorsLabel"), value: request.colors },
    { label: t("budgetLabel"), value: budget },
    {
      label: t("neededByLabel"),
      value: request.neededBy ? fmt(`${request.neededBy}T00:00:00+05:30`) : null,
    },
  ].filter((fact) => fact.value);

  return (
    <section className="space-y-5">
      <Link
        href="/account/custom-requests"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl text-secondary md:text-2xl">
          {t("request", { number: request.requestNumber })}
        </h2>
        <CustomStatusChip status={request.status} label={labels[request.status]} />
      </div>
      <p className="text-sm text-muted-foreground">
        {t("requestedOn", { date: fmt(request.createdAt, true) })}
      </p>

      {request.status === "CANCELLED" || request.status === "DECLINED" ? (
        <div className="rounded-card border border-destructive/40 bg-surface p-4 text-sm">
          <p className="font-medium">
            {request.status === "DECLINED" ? t("declinedNote") : t("cancelledNote")}
          </p>
          {request.status === "DECLINED" && request.declineReason ? (
            <p className="text-muted-foreground">{request.declineReason}</p>
          ) : null}
          {request.cancelReason ? (
            <p className="text-muted-foreground">{request.cancelReason}</p>
          ) : null}
          {request.paid > 0 ? <p className="mt-1">{t("refundNote")}</p> : null}
        </div>
      ) : WORK.includes(request.status) ? (
        <div className="rounded-card border border-border bg-surface p-4">
          <CustomProgress
            status={request.status}
            labels={labels}
            dates={dates}
            title={t("history")}
          />
        </div>
      ) : null}

      {request.status === "REQUESTED" ? (
        <p className="rounded-card border border-border bg-surface-muted p-4 text-sm">
          {t("waitingQuote")}
        </p>
      ) : null}

      {q && !closed ? (
        <div className="space-y-4 rounded-card border border-highlight bg-surface p-4 md:p-5">
          <h3 className="font-sans text-base font-semibold">{t("quoteTitle")}</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{t("price")}</dt>
            <dd className="text-base font-semibold tabular-nums">{formatINR(q.price)}</dd>
            <dt className="text-muted-foreground">
              {q.advancePercent >= 100
                ? t("FULL")
                : t("advanceLabel", { percent: q.advancePercent })}
            </dt>
            <dd className="tabular-nums">
              {q.advancePercent >= 100
                ? t("fullUpfront")
                : q.advance > 0
                  ? formatINR(q.advance)
                  : t("noAdvance")}
            </dd>
            {q.estimatedDays ? (
              <>
                <dt className="text-muted-foreground">{t("time")}</dt>
                <dd>{t("days", { days: q.estimatedDays })}</dd>
              </>
            ) : null}
          </dl>
          {q.message ? (
            <div className="rounded-card bg-surface-muted p-3 text-sm">
              <p className="mb-1 font-medium">{t("messageFrom")}</p>
              <p className="whitespace-pre-line text-muted-foreground">{q.message}</p>
            </div>
          ) : null}
          {request.status === "QUOTED" && request.address && request.due ? (
            <p className="text-sm">
              {t("advanceWaiting", { amount: formatINR(request.due.amount) })}
            </p>
          ) : null}
          {request.due?.stage === "balance" ? (
            <p className="text-sm">
              {request.status === "READY"
                ? t("balanceReady")
                : t("balanceEarly", { amount: formatINR(request.due.amount) })}
            </p>
          ) : null}
          {request.canRespond || request.due ? (
            <CustomRequestActions
              requestNumber={request.requestNumber}
              canRespond={request.canRespond}
              due={request.due}
              addresses={addresses}
              siteName={settings["site.name"]}
            />
          ) : null}
        </div>
      ) : null}

      {request.trackingNumber || request.courierName ? (
        <div className="space-y-2 rounded-card border border-border bg-surface p-4">
          <h3 className="font-sans text-base font-semibold">{t("tracking")}</h3>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{t("courier")}</dt>
            <dd>{request.courierName ?? "-"}</dd>
            <dt className="text-muted-foreground">{t("trackingNumber")}</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="break-all font-mono">{request.trackingNumber ?? "-"}</span>
              {request.trackingNumber ? <CopyText text={request.trackingNumber} /> : null}
            </dd>
          </dl>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr] [&>*]:min-w-0">
        <div className="space-y-3 rounded-card border border-border bg-surface p-4">
          <h3 className="font-sans text-base font-semibold">{t("yourIdea")}</h3>
          <p className="whitespace-pre-line break-words text-sm">{request.description}</p>
          {facts.length > 0 ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {facts.map((fact) => (
                <div key={fact.label} className="contents">
                  <dt className="text-muted-foreground">{fact.label}</dt>
                  <dd className="break-words">{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {request.images.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">{t("photos")}</p>
              <ul className="flex flex-wrap gap-2">
                {request.images.map((url, index) => (
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block size-24 overflow-hidden rounded-media border border-border bg-surface-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- the customer's own reference photo */}
                      <img
                        src={thumb(url)}
                        alt={t("photo", { number: index + 1 })}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          {q ? (
            <div className="space-y-2 rounded-card border border-border bg-surface p-4 text-sm">
              <h3 className="font-sans text-base font-semibold">{t("paymentsTitle")}</h3>
              {request.payments.length > 0 ? (
                <ul className="space-y-1">
                  {request.payments.map((payment, index) => (
                    <li key={index} className="flex justify-between gap-3">
                      <span>
                        {t(payment.kind as "ADVANCE")}
                        {payment.paidAt ? (
                          <span className="text-xs text-muted-foreground">
                            {" "}
                            · {fmt(payment.paidAt)}
                          </span>
                        ) : null}
                        {payment.status === "REFUNDED" ? (
                          <span className="text-xs text-muted-foreground"> · {t("refunded")}</span>
                        ) : null}
                      </span>
                      <span className="tabular-nums">{formatINR(payment.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <dl className="space-y-1 border-t border-border pt-2">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t("paidSoFar")}</dt>
                  <dd className="tabular-nums">{formatINR(request.paid)}</dd>
                </div>
                {!closed ? (
                  <div className="flex justify-between font-semibold">
                    <dt>{t("balance")}</dt>
                    <dd className="tabular-nums">
                      {request.balanceDue > 0 ? formatINR(request.balanceDue) : t("fullyPaid")}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ) : null}

          {a ? (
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

      {request.timeline.length > 0 ? (
        <details className="rounded-card border border-border bg-surface p-4 text-sm">
          <summary className="cursor-pointer font-medium">{t("history")}</summary>
          <ol className="mt-3 space-y-2 border-l-2 border-border pl-4">
            {[...request.timeline].reverse().map((entry, index) => (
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
