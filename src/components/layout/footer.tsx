import { getTranslations } from "next-intl/server";
import { BrandLogo } from "@/components/layout/brand-logo";
import { SocialIcons } from "@/components/layout/social-icons";
import { mainNav, policyNav } from "@/config/site";
import { Link } from "@/i18n/navigation";
import type { SiteInfo } from "@/lib/site-info";
import { whatsappHref } from "@/lib/whatsapp";

const linkClass =
  "inline-flex min-h-9 items-center text-footer-foreground/85 hover:text-footer-foreground hover:underline";

const headingClass =
  "font-sans text-sm font-semibold uppercase tracking-wider text-footer-foreground";

// Name, logo, contact details and social links come from Admin > Settings.
export async function Footer({ site }: { site: SiteInfo }) {
  const t = await getTranslations();
  const year = new Date().getFullYear();
  const hasContact = Boolean(site.phone || site.email || site.city || site.supportHours);
  const whatsapp = whatsappHref(site.whatsappNumber, t("whatsapp.message"));
  const social = [
    ...site.social.map((item) => ({ network: item.label, href: item.href })),
    ...(whatsapp ? [{ network: "WhatsApp" as const, href: whatsapp }] : []),
  ];

  return (
    <footer className="mt-16 bg-footer text-footer-foreground">
      {/* Thin foil-gold rule on top of the maroon band. */}
      <div aria-hidden className="h-1 bg-gradient-to-r from-transparent via-brand to-transparent" />
      <div className="container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <BrandLogo src={site.logoUrl} width={60} height={50} className="h-12 w-auto" />
            <span className="font-heading text-2xl font-semibold">{site.name}</span>
          </div>
          <p className="mt-4 max-w-sm text-sm text-footer-foreground/85">{t("footer.about")}</p>
          <SocialIcons
            className="mt-5"
            links={social}
            label={(name) => t("footer.followUs", { name })}
          />
        </div>

        <nav aria-label={t("footer.explore")}>
          <h2 className={headingClass}>{t("footer.explore")}</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {mainNav
              .filter((item) => site.showBlog || item.href !== "/blog")
              .map((item) => (
                <li key={item.href}>
                  <Link href={item.href} prefetch={item.prefetch} className={linkClass}>
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>

        <nav aria-label={t("footer.help")}>
          <h2 className={headingClass}>{t("footer.help")}</h2>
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

        {hasContact ? (
          <div>
            <h2 className={headingClass}>{t("footer.contact")}</h2>
            <ul className="mt-3 space-y-1 text-sm text-footer-foreground/85">
              {site.phone ? (
                <li>
                  <a href={`tel:${site.phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
                    {site.phone}
                  </a>
                </li>
              ) : null}
              {site.email ? (
                <li>
                  <a href={`mailto:${site.email}`} className={`${linkClass} break-all`}>
                    {site.email}
                  </a>
                </li>
              ) : null}
              {site.city ? <li className="py-1">{site.city}</li> : null}
              {site.supportHours ? <li className="py-1">{site.supportHours}</li> : null}
            </ul>
          </div>
        ) : null}
      </div>
      <div className="border-t border-footer-foreground/15">
        {/* Extra bottom room on phones so the floating WhatsApp button never covers this text. */}
        <div className="container flex flex-col gap-2 pb-24 pt-5 text-xs text-footer-foreground/75 sm:flex-row sm:justify-between sm:pb-5 sm:pr-24">
          <p>
            © {year} {site.name}. {t("footer.rights")}
          </p>
          <p>{t("footer.securePayments")}</p>
        </div>
      </div>
    </footer>
  );
}
