import { BadgeCheck, CreditCard, Package, Paintbrush, Quote, type LucideIcon } from "lucide-react";
import Image from "next/image";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Reveal } from "@/components/motion/reveal";
import { FaqList } from "@/components/storefront/faq-list";
import { localizeFaq } from "@/lib/faq";
import { HeroSlider } from "@/components/storefront/hero-slider";
import { MediaCard } from "@/components/storefront/media-card";
import { PaintingGrid } from "@/components/storefront/painting-card";
import { Section } from "@/components/storefront/section";
import { StoreImage } from "@/components/storefront/store-image";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { absoluteUrl, pageMetadata, jsonLdHtml, siteUrl } from "@/lib/seo";
import { getSettings, localized } from "@/lib/settings";
import { getSiteInfo } from "@/lib/site-info";
import { cn } from "@/lib/utils";
import {
  getBanners,
  getCategories,
  getFeaturedPaintings,
  getMedia,
  getTestimonials,
  type Locale,
} from "@/services/catalog";

const HOME_FAQ_COUNT = 6;

const TRUST_ICONS: LucideIcon[] = [Paintbrush, BadgeCheck, Package, CreditCard];

/** "[Sample] text" from the seed: the marker is for the admin, not for visitors. */
function withoutSampleMarker(text: string): string {
  return text.replace(/^\[Sample\]\s*/, "");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, path: "/" });
}

/** Organization and WebSite structured data (name, logo, social profiles, contact). */
async function organizationJsonLd(locale: string) {
  const site = await getSiteInfo(locale);
  const url = `${siteUrl()}${locale === "hi" ? "/hi" : ""}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: site.name,
      url: siteUrl(),
      logo: absoluteUrl(site.logoFullUrl),
      description: site.tagline,
      ...(site.social.length ? { sameAs: site.social.map((link) => link.href) } : {}),
      ...(site.phone || site.email
        ? {
            contactPoint: {
              "@type": "ContactPoint",
              contactType: "customer service",
              ...(site.phone ? { telephone: site.phone } : {}),
              ...(site.email ? { email: site.email } : {}),
              availableLanguage: ["en", "hi"],
            },
          }
        : {}),
      ...(site.city
        ? {
            address: { "@type": "PostalAddress", addressLocality: site.city, addressCountry: "IN" },
          }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: site.name,
      url,
      inLanguage: locale === "hi" ? "hi-IN" : "en-IN",
    },
  ];
}

// Home (07-pages.md): at most 8 sections, all from admin data. Static, revalidated by tag.
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  setRequestLocale(raw);
  const locale: Locale = raw === "hi" ? "hi" : "en";
  const [t, ts, ta, tf, settings, banners, featured, categories, media, testimonials] =
    await Promise.all([
      getTranslations("home"),
      getTranslations("shop"),
      getTranslations("about"),
      getTranslations("faq"),
      getSettings(),
      getBanners(locale),
      getFeaturedPaintings(locale),
      getCategories(locale),
      getMedia(locale),
      getTestimonials(locale),
    ]);

  const faqs = localizeFaq(settings["faq.items"], locale);
  const trust = settings["home.trustChips"].map((chip, index) => ({
    icon: TRUST_ICONS[index % TRUST_ICONS.length]!,
    label: localized(chip, locale),
  }));
  const artistsStory = withoutSampleMarker(localized(settings["home.artistsStory"], locale));
  const customIntro = localized(settings["custom.intro"], locale);
  const tagline = localized(settings["site.tagline"], locale);

  const jsonLd = await organizationJsonLd(locale);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      {banners.length > 0 ? (
        <>
          <h1 className="sr-only">
            {settings["site.name"]}: {tagline}
          </h1>
          <HeroSlider slides={banners} />
        </>
      ) : (
        <section className="container grid items-center gap-10 py-10 md:grid-cols-2 md:py-16">
          <div className="animate-fade-up text-center md:text-left">
            <h1 className="gold-sheen inline-block text-secondary">{t("heroTitle")}</h1>
            <p className="mx-auto mt-4 max-w-md text-lg text-muted-foreground md:mx-0">{tagline}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row md:justify-start">
              <Link href="/shop" className={buttonVariants({ size: "lg" })}>
                {t("shopNow")}
              </Link>
              <Link
                href="/custom-order"
                prefetch={false}
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                {t("customOrder")}
              </Link>
            </div>
          </div>
          <div className="mx-auto rounded-card bg-logo-plate p-0 dark:p-6">
            <Image
              src={settings["site.logoFullUrl"] ?? "/brand/logo-full.webp"}
              alt=""
              width={380}
              height={480}
              priority
              sizes="(min-width: 768px) 380px, 70vw"
              className="h-auto w-[70vw] max-w-[380px] animate-fade-in"
            />
          </div>
        </section>
      )}

      {trust.length > 0 ? (
        <section className="border-y border-border bg-surface-muted/60">
          <ul
            className={cn(
              "container grid gap-4 py-6 md:py-8",
              trust.length >= 4 ? "grid-cols-2 md:grid-cols-4" : "grid-cols-1 sm:grid-cols-3",
            )}
          >
            {trust.map((item, index) => (
              <Reveal
                as="li"
                key={item.label}
                delay={index * 80}
                className="flex flex-col items-center gap-2 text-center"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface text-primary shadow-sm">
                  <item.icon className="size-6" strokeWidth={1.5} aria-hidden />
                </span>
                <span className="text-sm font-medium">{item.label}</span>
              </Reveal>
            ))}
          </ul>
        </section>
      ) : null}

      {featured.length > 0 ? (
        <Section
          title={t("featuredTitle")}
          intro={t("featuredText")}
          link={{ href: "/shop", label: t("viewAll") }}
        >
          <PaintingGrid
            paintings={featured}
            soldLabel={ts("sold")}
            priorityCount={banners.length > 0 ? 0 : 2}
          />
        </Section>
      ) : null}

      {categories.length > 0 ? (
        <Section title={t("categoriesTitle")} className="pt-0 md:pt-0">
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link
                  href={`/shop?category=${category.slug}`}
                  className="group relative block aspect-square overflow-hidden rounded-card border border-border bg-surface-muted"
                >
                  <StoreImage
                    src={category.image}
                    alt=""
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="transition-transform duration-standard ease-smooth motion-reduce:transform-none md:group-hover:scale-[1.04]"
                  />
                  <span
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"
                  />
                  <span className="absolute inset-x-0 bottom-0 p-3 text-white md:p-4">
                    <span className="block font-heading text-lg font-semibold md:text-xl">
                      {category.name}
                    </span>
                    <span className="block text-xs text-white/85">
                      {t("paintingsCount", { count: category.count })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {/* Deep navy in both themes (the navy token turns light in dark mode, for text). */}
      <section className="bg-[#1e2347] text-white dark:bg-[#151933]">
        <Reveal className="container grid items-center gap-8 py-12 md:grid-cols-[2fr_3fr] md:py-16">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-card border border-white/20 bg-white/5">
            <StoreImage
              src={settings["home.artistsImageUrl"] ?? settings["site.logoFullUrl"]}
              alt=""
              sizes="(min-width: 768px) 40vw, 90vw"
              fit={settings["home.artistsImageUrl"] ? "cover" : "contain"}
            />
          </div>
          <div className="space-y-4">
            <h2 className="text-[#f2d48a]">{t("artistsTitle")}</h2>
            <span aria-hidden className="block h-0.5 w-14 bg-brand" />
            <p className="whitespace-pre-line text-lg leading-relaxed text-white/90">
              {artistsStory}
            </p>
            <Link href="/about" className={buttonVariants({ variant: "highlight" })}>
              {t("artistsLink")}
            </Link>
          </div>
        </Reveal>
      </section>

      {media.length > 0 ? (
        <Section title={t("mediaTitle")} link={{ href: "/about#media", label: t("mediaLink") }}>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {media.slice(0, 3).map((item) => (
              <li key={item.id}>
                <MediaCard item={item} typeLabel={ta(item.type)} locale={locale} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <section className="container pb-12 md:pb-16">
        <Reveal className="relative overflow-hidden rounded-card border border-border bg-surface-muted px-6 py-10 text-center md:px-12 md:py-14">
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-brand to-transparent"
          />
          <h2 className="text-secondary">{t("customTitle")}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">{customIntro}</p>
          <Link
            href="/custom-order"
            prefetch={false}
            className={buttonVariants({ size: "lg", className: "mt-6" })}
          >
            {t("customButton")}
          </Link>
        </Reveal>
      </section>

      {testimonials.length > 0 ? (
        <Section title={t("testimonialsTitle")} className="pt-0 md:pt-0">
          <ul className="grid gap-4 md:grid-cols-3">
            {testimonials.map((item) => (
              <li
                key={item.id}
                className="flex h-full flex-col rounded-card border border-border bg-surface p-5"
              >
                <Quote className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
                <blockquote className="mt-3 flex-1 text-base leading-relaxed">
                  {item.quote}
                </blockquote>
                <div className="mt-4 flex items-center gap-3">
                  {item.photoUrl ? (
                    <span className="relative size-10 overflow-hidden rounded-full border border-border">
                      <StoreImage src={item.photoUrl} alt="" sizes="40px" />
                    </span>
                  ) : (
                    <span className="inline-flex size-10 items-center justify-center rounded-full bg-surface-muted font-heading text-secondary">
                      {item.name.charAt(0)}
                    </span>
                  )}
                  <p className="text-sm">
                    <span className="font-semibold">{item.name}</span>
                    {item.city ? (
                      <span className="text-muted-foreground">, {item.city}</span>
                    ) : null}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {/* FAQ above the footer: the first 6 questions from Admin > Settings > FAQ. */}
      {faqs.length > 0 ? (
        <Section
          id="faq"
          title={tf("title")}
          link={{ href: "/faq", label: tf("all") }}
          className="pt-0 md:pt-0"
        >
          <FaqList items={faqs.slice(0, HOME_FAQ_COUNT)} twoColumns />
        </Section>
      ) : null}
    </>
  );
}
