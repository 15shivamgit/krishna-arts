import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations();
  return (
    <section className="container py-20 text-center">
      <p className="font-heading text-6xl font-semibold text-brand">404</p>
      <h1 className="mt-2 text-secondary">{t("notFound.title")}</h1>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">{t("notFound.text")}</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href="/" className={buttonVariants()}>
          {t("pages.backHome")}
        </Link>
        <Link href="/shop" className={buttonVariants({ variant: "outline" })}>
          {t("pages.goToShop")}
        </Link>
      </div>
    </section>
  );
}
