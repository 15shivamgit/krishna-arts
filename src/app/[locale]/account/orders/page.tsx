import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountEmpty } from "@/components/account/account-empty";

// The order list and detail are built in Phase 8 (docs/tasks/phase-8.md).
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("orders") };
}

export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <AccountEmpty
      title={t("ordersEmpty")}
      text={t("ordersSoon")}
      action={{ href: "/shop", label: t("browse") }}
    />
  );
}
