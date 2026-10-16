import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountEmpty } from "@/components/account/account-empty";

// The request list, quotes and payments are built in Phase 9 (docs/tasks/phase-9.md).
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("customRequests") };
}

export default async function CustomRequestsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <AccountEmpty
      title={t("customEmpty")}
      text={t("customSoon")}
      action={{ href: "/custom-order", label: t("requestCustom") }}
    />
  );
}
