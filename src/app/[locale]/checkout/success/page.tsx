import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { RefreshWhilePending } from "@/components/checkout/refresh-while-pending";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";
import { getPrisma } from "@/lib/prisma";
import { requireUserPage } from "@/lib/session";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ order?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("successTitle"), robots: { index: false } };
}

export const dynamic = "force-dynamic";

// After Razorpay: thank-you for a paid order; "confirming" while the webhook or verify call is
// still finishing (the page refreshes itself); a note when the payment came after cancellation.
export default async function CheckoutSuccessPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { order: orderNumber } = await searchParams;
  const user = await requireUserPage(locale, `/checkout/success?order=${orderNumber ?? ""}`);
  if (!orderNumber || !/^KA-\d{4}-\d{6}$/.test(orderNumber)) notFound();
  const order = await getPrisma().order.findFirst({
    where: { orderNumber, userId: user.id },
    include: {
      items: { select: { id: true, titleSnapshot: true, quantity: true, unitPrice: true } },
    },
  });
  if (!order) notFound();
  const t = await getTranslations("checkout");

  const pending = order.status === "PENDING";
  const cancelled = order.status === "CANCELLED";

  return (
    <div className="container max-w-2xl py-10 md:py-16">
      <div className="space-y-4 rounded-card border border-border bg-surface p-6 text-center md:p-10">
        {pending ? (
          <Clock className="mx-auto size-12 text-warning" strokeWidth={1.5} aria-hidden />
        ) : cancelled ? (
          <XCircle className="mx-auto size-12 text-destructive" strokeWidth={1.5} aria-hidden />
        ) : (
          <CheckCircle2
            className="mx-auto size-12 animate-fade-up text-success"
            strokeWidth={1.5}
            aria-hidden
          />
        )}
        <h1 className="text-secondary">{cancelled ? t("cancelledTitle") : t("successTitle")}</h1>
        <p className="text-lg">
          {pending
            ? t("confirming")
            : cancelled
              ? order.paymentStatus === "PAID"
                ? t("paidAfterCancel")
                : t("cancelled")
              : t("successText", { number: order.orderNumber })}
        </p>
        {pending ? <RefreshWhilePending /> : null}
        {!pending && !cancelled ? <p className="text-muted-foreground">{t("nextSteps")}</p> : null}

        <ul className="mx-auto max-w-md divide-y divide-border border-y border-border text-left text-sm">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 py-2">
              <span>
                {item.quantity} × {item.titleSnapshot.replace(/^\[Sample\]\s*/, "")}
              </span>
              <span className="tabular-nums">{formatINR(item.unitPrice * item.quantity)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-4 py-2 font-semibold">
            <span>
              {t("total")} ({order.orderNumber})
            </span>
            <span className="tabular-nums">{formatINR(order.total)}</span>
          </li>
        </ul>

        <div className="flex flex-col justify-center gap-2 pt-2 sm:flex-row">
          <Link href="/account/orders" className={buttonVariants()}>
            {t("myOrders")}
          </Link>
          <Link href="/shop" className={buttonVariants({ variant: "outline" })}>
            {t("keepShopping")}
          </Link>
        </div>
      </div>
    </div>
  );
}
