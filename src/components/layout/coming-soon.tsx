import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Placeholder for menu pages that later phases build, so the menu never leads to a 404. */
export async function ComingSoon({ title }: { title: string }) {
  const t = await getTranslations("pages");
  return (
    <section className="container py-16 text-center">
      <h1 className="text-secondary">{title}</h1>
      <p className="mt-3 text-muted-foreground">{t("comingSoon")}</p>
      <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-8" })}>
        {t("backHome")}
      </Link>
    </section>
  );
}
