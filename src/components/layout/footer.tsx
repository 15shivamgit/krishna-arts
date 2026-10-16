import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { mainNav, policyNav, siteConfig } from "@/config/site";
import { Link } from "@/i18n/navigation";

const linkClass =
  "inline-flex min-h-9 items-center text-footer-foreground/85 hover:text-footer-foreground hover:underline";

export async function Footer() {
  const t = await getTranslations();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 bg-footer text-footer-foreground">
      {/* Thin foil-gold rule on top of the maroon band. */}
      <div aria-hidden className="h-1 bg-gradient-to-r from-transparent via-brand to-transparent" />
      <div className="container grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <Image
              src={siteConfig.logo.emblem}
              alt=""
              width={60}
              height={50}
              className="h-12 w-auto"
            />
            <span className="font-heading text-2xl font-semibold">{t("brand.name")}</span>
          </div>
          <p className="mt-4 max-w-sm text-sm text-footer-foreground/85">{t("footer.about")}</p>
        </div>

        <nav aria-label={t("footer.explore")}>
          <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-footer-foreground">
            {t("footer.explore")}
          </h2>
          <ul className="mt-3 space-y-1 text-sm">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkClass}>
                  {t(`nav.${item.key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t("footer.help")}>
          <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-footer-foreground">
            {t("footer.help")}
          </h2>
          <ul className="mt-3 space-y-1 text-sm">
            {policyNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkClass}>
                  {t(`footer.${item.key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-footer-foreground/15">
        {/* Extra bottom room on phones so the floating WhatsApp button never covers this text. */}
        <div className="container flex flex-col gap-2 pb-24 pt-5 text-xs text-footer-foreground/75 sm:flex-row sm:justify-between sm:pb-5 sm:pr-24">
          <p>
            © {year} {t("brand.name")}. {t("footer.rights")}
          </p>
          <p>{t("footer.securePayments")}</p>
        </div>
      </div>
    </footer>
  );
}
