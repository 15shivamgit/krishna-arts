import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Closing band on the blog pages: from a story to the shop or a custom painting. */
export async function BlogCtaBand() {
  const t = await getTranslations("blog");
  return (
    // -mb-16 cancels the footer's top margin, so the band sits directly on the footer.
    <section className="-mb-16 bg-[#1e2347] text-white dark:bg-[#151933]">
      <div className="container flex flex-col items-start gap-5 py-12 md:flex-row md:items-center md:justify-between md:py-14">
        <div className="max-w-xl space-y-2">
          <h2 className="text-[#f2d48a]">{t("ctaTitle")}</h2>
          <p className="text-white/90 md:text-lg">{t("ctaText")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/shop" className={buttonVariants({ variant: "highlight", size: "lg" })}>
            {t("ctaShop")}
          </Link>
          <Link
            href="/custom-order"
            prefetch={false}
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "border-white/40 bg-transparent text-white hover:bg-white/10",
            })}
          >
            {t("ctaCustom")}
          </Link>
        </div>
      </div>
    </section>
  );
}
