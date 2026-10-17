import { getLocale, getTranslations } from "next-intl/server";
import { BrandLogo } from "@/components/layout/brand-logo";
import { NewsletterForm } from "@/components/layout/newsletter-form";
import { SocialIcons } from "@/components/layout/social-icons";
import { mainNav, policyNav } from "@/config/site";
import { Link } from "@/i18n/navigation";
import type { SiteInfo } from "@/lib/site-info";
import { whatsappHref } from "@/lib/whatsapp";

const HEADING = "mb-3 font-sans text-sm font-semibold tracking-wide text-footer-foreground";
const LINK =
  "inline-flex min-h-9 items-center text-sm text-footer-foreground/80 transition-colors duration-micro hover:text-footer-foreground hover:underline underline-offset-4";
const MAX_SHOP_LINKS = 5;

/** A gold-foil peacock feather, far right on wide screens (decoration only). */
function Feather() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 240"
      className="pointer-events-none absolute -right-2 bottom-0 hidden h-60 w-auto opacity-80 xl:block"
    >
      <path d="M58 240C56 170 60 110 72 40" fill="none" stroke="#d9a33f" strokeWidth="2.5" />
      <ellipse cx="74" cy="46" rx="26" ry="38" fill="#d9a33f" opacity=".85" />
      <ellipse cx="74" cy="50" rx="15" ry="23" fill="#1e2347" />
      <ellipse cx="74" cy="54" rx="8" ry="12" fill="#2f8f83" />
      <path
        d="M58 200c-18-10-30-26-36-46M60 170c-16-8-26-22-30-38M62 140c-12-8-20-18-22-32M60 200c16-12 30-30 36-52M62 168c14-10 24-24 28-42"
        fill="none"
        stroke="#d9a33f"
        strokeWidth="1.5"
        opacity=".7"
      />
    </svg>
  );
}

/**
 * Footer on the maroon brand band (layout from Kratavo): brand, link columns, newsletter and
 * social icons, then contact and the legal details (address, GSTIN, grievance officer) when they
 * are filled in Admin > Settings. Categories come from the catalog.
 */
export async function Footer({
  site,
  categories,
}: {
  site: SiteInfo;
  categories: { slug: string; name: string }[];
}) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const year = new Date().getFullYear();
  const whatsapp = whatsappHref(site.whatsappNumber, t("whatsapp.message"));
  const social = [
    ...site.social.map((item) => ({ network: item.label, href: item.href })),
    ...(whatsapp ? [{ network: "WhatsApp" as const, href: whatsapp }] : []),
  ];
  const quickLinks = [
    ...mainNav
      .filter((item) => site.showBlog || item.href !== "/blog")
      .map((item) => ({ href: item.href, label: t(`nav.${item.key}`), prefetch: item.prefetch })),
    { href: "/account/orders", label: t("footer.trackOrder"), prefetch: false },
    { href: "/account", label: t("footer.myAccount"), prefetch: false },
  ];
  const helpLinks = [
    { href: "/faq", label: t("footer.faq") },
    ...policyNav.map((item) => ({ href: item.href, label: t(`footer.${item.key}`) })),
  ];
  const { legal } = site;
  const officer = legal.grievance;
  const hasOfficer = Boolean(officer.name || officer.email || officer.phone);
  const address = legal.address ?? site.city;
  const hasLegal = hasOfficer || Boolean(legal.gstin);

  return (
    <footer className="mt-16 bg-footer text-footer-foreground">
      {/* Thin foil-gold rule on top of the maroon band. */}
      <div aria-hidden className="h-1 bg-gradient-to-r from-transparent via-brand to-transparent" />
      <div className="relative overflow-hidden">
        <Feather />
        <div className="container relative grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.6fr] lg:gap-8">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3" aria-label={site.name}>
              <BrandLogo src={site.logoUrl} width={60} height={50} className="h-12 w-auto" />
              <span className="whitespace-nowrap font-heading text-xl font-semibold xl:text-2xl">
                {site.name}
              </span>
            </Link>
            <p className="max-w-xs text-sm text-footer-foreground/80">{t("footer.about")}</p>
          </div>

          <nav aria-label={t("footer.quickLinks")}>
            <h2 className={HEADING}>{t("footer.quickLinks")}</h2>
            <ul className="space-y-0.5">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} prefetch={link.prefetch} className={LINK}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("footer.shopTitle")}>
            <h2 className={HEADING}>{t("footer.shopTitle")}</h2>
            <ul className="space-y-0.5">
              {categories.slice(0, MAX_SHOP_LINKS).map((category) => (
                <li key={category.slug}>
                  <Link href={`/shop?category=${category.slug}`} className={LINK}>
                    {category.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/shop" className={`${LINK} font-medium text-footer-foreground`}>
                  {t("footer.viewAll")}
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label={t("footer.helpPolicies")}>
            <h2 className={HEADING}>{t("footer.helpPolicies")}</h2>
            <ul className="space-y-0.5">
              {helpLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={LINK}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-4 lg:border-l lg:border-footer-foreground/15 lg:pl-8">
            <div>
              <h2 className={HEADING}>{t("footer.communityTitle")}</h2>
              <p className="mb-3 text-sm text-footer-foreground/80">{t("footer.communityText")}</p>
              <NewsletterForm
                labels={{
                  email: t("footer.emailLabel"),
                  placeholder: t("footer.emailPlaceholder"),
                  subscribe: t("footer.subscribe"),
                  subscribing: t("footer.subscribing"),
                  done: t("footer.subscribed"),
                }}
              />
            </div>
            <SocialIcons links={social} label={(name) => t("footer.followUs", { name })} />
          </div>
        </div>
      </div>

      {site.email || site.phone || address || hasLegal ? (
        <div className="border-t border-footer-foreground/15">
          <div className="container grid gap-6 py-6 text-sm text-footer-foreground/80 md:grid-cols-2">
            <address className="space-y-1 not-italic">
              <p className="font-medium text-footer-foreground">{t("footer.contact")}</p>
              {site.email || site.phone ? (
                <p className="flex flex-wrap gap-x-2">
                  {site.email ? (
                    <a
                      href={`mailto:${site.email}`}
                      className="break-all underline-offset-4 hover:text-footer-foreground hover:underline"
                    >
                      {site.email}
                    </a>
                  ) : null}
                  {site.email && site.phone ? <span aria-hidden>·</span> : null}
                  {site.phone ? (
                    <a
                      href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}
                      className="underline-offset-4 hover:text-footer-foreground hover:underline"
                    >
                      {site.phone}
                    </a>
                  ) : null}
                </p>
              ) : null}
              {address ? <p className="whitespace-pre-line">{address}</p> : null}
              {site.supportHours ? <p>{site.supportHours}</p> : null}
            </address>
            {hasLegal ? (
              <div className="space-y-1">
                {hasOfficer ? (
                  <p>
                    <span className="font-medium text-footer-foreground">
                      {t("footer.grievance")}:{" "}
                    </span>
                    {[officer.name, officer.email, officer.phone].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                {legal.gstin ? (
                  <p>
                    <span className="font-medium text-footer-foreground">
                      {t("footer.gstin")}:{" "}
                    </span>
                    {legal.gstin}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="border-t border-footer-foreground/15">
        {/* Extra bottom room on phones so the floating WhatsApp button never covers this text. */}
        <div className="container flex flex-col gap-2 pb-24 pt-5 text-xs text-footer-foreground/75 sm:flex-row sm:items-center sm:justify-between sm:pb-5 sm:pr-24">
          <p>
            © {year} {site.name}. {t("footer.rights")} · {t("footer.securePayments")}
          </p>
          {/* Letter spacing would break Devanagari conjuncts, so only English is spaced out. */}
          <p
            className={
              locale === "hi" ? "text-[#f2d48a]" : "uppercase tracking-[0.18em] text-[#f2d48a]"
            }
          >
            {t("footer.tagline")}
          </p>
        </div>
      </div>
    </footer>
  );
}
