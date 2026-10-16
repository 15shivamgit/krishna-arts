import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountEmpty } from "@/components/account/account-empty";
import { OrderStatusChip } from "@/components/account/order-status-badge";
import { StoreImage } from "@/components/storefront/store-image";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";
import { requireUserPage } from "@/lib/session";
import { listCustomerOrders } from "@/services/customer-orders";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "orders" });
  return { title: t("title") };
}

// The customer's orders, newest first (a painting shop rarely passes 50; older ones via the API).
export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, "/account/orders");
  const [t, ta, page] = await Promise.all([
    getTranslations("orders"),
    getTranslations("account"),
    listCustomerOrders(user.id, { limit: 50 }),
  ]);

  if (page.items.length === 0) {
    return (
      <AccountEmpty
        title={ta("ordersEmpty")}
        text={ta("ordersSoon")}
        action={{ href: "/shop", label: ta("browse") }}
      />
    );
  }

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

  return (
    <section className="space-y-4">
      <h2 className="text-xl text-secondary">{t("title")}</h2>
      <ul className="space-y-3">
        {page.items.map((order) => (
          <li key={order.orderNumber}>
            <Link
              href={`/account/orders/${order.orderNumber}`}
              className="flex gap-4 rounded-card border border-border bg-surface p-3 transition-colors hover:border-primary/60 md:p-4"
            >
              <span className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-media border border-border bg-surface-muted">
                <StoreImage src={order.image} alt="" sizes="64px" />
              </span>
              <span className="min-w-0 flex-1 space-y-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{t("order", { number: order.orderNumber })}</span>
                  <OrderStatusChip status={order.status} label={t(order.status)} />
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {order.items > 1
                    ? t("itemsMore", { title: order.firstTitle, count: order.items - 1 })
                    : order.firstTitle}
                </span>
                <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>{t("placedOn", { date: date(order.createdAt) })}</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatINR(order.total)}
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
