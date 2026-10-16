import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContactForm } from "@/components/storefront/contact-form";
import { buttonVariants } from "@/components/ui/button";
import { getSiteInfo } from "@/lib/site-info";
import { whatsappHref } from "@/lib/whatsapp";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return {
    title: t("title"),
    description: t("intro"),
    alternates: { canonical: locale === "hi" ? "/hi/contact" : "/contact" },
  };
}

// Contact (07-pages.md): form, WhatsApp, phone, email, social links and city (no street address).
export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tw, site] = await Promise.all([
    getTranslations("contact"),
    getTranslations("whatsapp"),
    getSiteInfo(locale),
  ]);
  const whatsapp = whatsappHref(site.whatsappNumber, tw("message"));

  return (
    <div className="container py-10 md:py-14">
      <header className="mb-8 max-w-2xl space-y-2">
        <h1 className="text-secondary">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[3fr_2fr] [&>*]:min-w-0">
        <section
          aria-labelledby="form-title"
          className="rounded-card border border-border bg-surface p-5 md:p-8"
        >
          <h2 id="form-title" className="mb-5 font-sans text-lg font-semibold">
            {t("formTitle")}
          </h2>
          <ContactForm />
        </section>
        <aside aria-labelledby="reach-title" className="space-y-5">
          <h2 id="reach-title" className="font-sans text-lg font-semibold">
            {t("reach")}
          </h2>
          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                size: "lg",
                className: "w-full bg-success hover:opacity-90",
              })}
            >
              <MessageCircle className="size-5" aria-hidden />
              {t("whatsapp")}
            </a>
          ) : null}
          <ul className="space-y-3 text-sm">
            {site.phone ? (
              <li className="flex items-center gap-3">
                <Phone className="size-5 shrink-0 text-primary" strokeWidth={1.5} aria-hidden />
                <a
                  href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}
                  className="underline-offset-2 hover:underline"
                >
                  {t("call")}: {site.phone}
                </a>
              </li>
            ) : null}
            {site.email ? (
              <li className="flex items-center gap-3">
                <Mail className="size-5 shrink-0 text-primary" strokeWidth={1.5} aria-hidden />
                <a
                  href={`mailto:${site.email}`}
                  className="break-all underline-offset-2 hover:underline"
                >
                  {site.email}
                </a>
              </li>
            ) : null}
            {site.city ? (
              <li className="flex items-center gap-3">
                <MapPin className="size-5 shrink-0 text-primary" strokeWidth={1.5} aria-hidden />
                <span>
                  <span className="sr-only">{t("location")}: </span>
                  {site.city}
                </span>
              </li>
            ) : null}
            {site.supportHours ? (
              <li className="flex items-center gap-3">
                <Clock className="size-5 shrink-0 text-primary" strokeWidth={1.5} aria-hidden />
                <span>
                  <span className="sr-only">{t("hours")}: </span>
                  {site.supportHours}
                </span>
              </li>
            ) : null}
          </ul>
          {site.social.length > 0 ? (
            <div className="space-y-2">
              <h3 className="font-sans text-sm font-semibold">{t("follow")}</h3>
              <ul className="flex flex-wrap gap-2">
                {site.social.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
