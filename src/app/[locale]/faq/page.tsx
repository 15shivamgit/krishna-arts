import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FaqList } from "@/components/storefront/faq-list";
import { faqJsonLd, localizeFaq } from "@/lib/faq";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { jsonLdHtml, pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { whatsappHref } from "@/lib/whatsapp";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "faq" });
  return pageMetadata({ locale, path: "/faq", title: t("title"), description: t("intro") });
}

// FAQ (07-pages.md): every question from Admin > Settings > FAQ, with FAQPage structured data,
// then a way to ask us directly.
export default async function FaqPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tw, settings] = await Promise.all([
    getTranslations("faq"),
    getTranslations("whatsapp"),
    getSettings(),
  ]);
  const items = localizeFaq(settings["faq.items"], locale);
  const whatsapp = whatsappHref(settings["site.whatsappNumber"], tw("message"));

  return (
    <div className="container max-w-3xl py-10 md:py-14">
      {items.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(faqJsonLd(items)) }}
        />
      ) : null}
      <header className="mb-8 space-y-2">
        <h1 className="text-secondary">{t("title")}</h1>
        <span aria-hidden className="block h-0.5 w-14 bg-brand" />
        <p className="text-muted-foreground">{t("intro")}</p>
      </header>
      {items.length > 0 ? (
        <FaqList items={items} />
      ) : (
        <p className="text-muted-foreground">{t("empty")}</p>
      )}
      <section className="mt-10 rounded-card border border-border bg-surface-muted p-6 text-center">
        <h2 className="font-sans text-lg font-semibold">{t("stillTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("stillText")}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ className: "bg-success hover:opacity-90" })}
            >
              <MessageCircle className="size-4" aria-hidden />
              WhatsApp
            </a>
          ) : null}
          <Link href="/contact" prefetch={false} className={buttonVariants({ variant: "outline" })}>
            {t("contact")}
          </Link>
        </div>
      </section>
    </div>
  );
}
