import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CartPageView } from "@/components/cart/cart-page-view";
import { getCurrentUser } from "@/lib/session";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cart" });
  return { title: t("title"), robots: { index: false } };
}

// Per visitor, never cached (14-performance-and-motion.md, Rendering).
export const dynamic = "force-dynamic";

export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, user] = await Promise.all([getTranslations("cart"), getCurrentUser()]);
  return (
    <div className="container py-8 md:py-12">
      <h1 className="mb-6 text-secondary">{t("title")}</h1>
      <CartPageView signedIn={Boolean(user)} />
    </div>
  );
}
