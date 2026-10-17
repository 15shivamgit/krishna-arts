import { Heart } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountEmpty } from "@/components/account/account-empty";
import { PaintingGrid } from "@/components/storefront/painting-card";
import { requireUserPage } from "@/lib/session";
import { listWishlist } from "@/services/wishlist";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "wishlist" });
  return { title: t("heading") };
}

// My wishlist: the saved paintings as shop cards (sold ones keep their badge); the heart on each
// card removes it.
export default async function WishlistPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, "/account/wishlist");
  const [t, ts, paintings] = await Promise.all([
    getTranslations("wishlist"),
    getTranslations("shop"),
    listWishlist(user.id, locale === "hi" ? "hi" : "en"),
  ]);

  if (paintings.length === 0) {
    return (
      <AccountEmpty
        title={t("empty")}
        text={t("emptyText")}
        action={{ href: "/shop", label: t("browse") }}
      />
    );
  }
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-xl text-secondary">
          <Heart className="size-5" aria-hidden />
          {t("heading")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>
      <PaintingGrid paintings={paintings} soldLabel={ts("sold")} />
    </section>
  );
}
