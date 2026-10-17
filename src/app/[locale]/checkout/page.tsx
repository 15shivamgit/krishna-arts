import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckoutView } from "@/components/checkout/checkout-view";
import { getSettings, localized } from "@/lib/settings";
import { requireUserPage } from "@/lib/session";
import { listAddresses } from "@/services/addresses";
import { findOpenOrder } from "@/services/checkout";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("title"), robots: { index: false } };
}

export const dynamic = "force-dynamic";

// Checkout (07-pages.md): login required; one page with address, summary and payment.
export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, "/checkout");
  const [t, addresses, open, settings] = await Promise.all([
    getTranslations("checkout"),
    listAddresses(user.id),
    findOpenOrder(user.id),
    getSettings(),
  ]);

  return (
    <div className="container py-8 md:py-12">
      <h1 className="mb-6 text-secondary">{t("title")}</h1>
      <CheckoutView
        addresses={addresses}
        openOrder={open ? { orderNumber: open.orderNumber, total: open.total } : null}
        siteName={settings["site.name"]}
        customsNote={localized(settings["shipping.customsNote"], locale)}
      />
    </div>
  );
}
