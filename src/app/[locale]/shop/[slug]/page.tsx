import { BadgeCheck, MessageCircle, RotateCcw, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AddToCart } from "@/components/cart/add-to-cart";
import { WhatsAppTopic } from "@/components/layout/whatsapp-button";
import { PaintingGallery } from "@/components/storefront/painting-gallery";
import { PaintingReviewsList } from "@/components/storefront/painting-reviews";
import { Section } from "@/components/storefront/section";
import { WishlistButton } from "@/components/account/wishlist-button";
import { SimilarPaintings } from "@/components/storefront/similar-paintings";
import { ShareButton } from "@/components/storefront/share-button";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";
import { percentOff } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";
import { whatsappHref } from "@/lib/whatsapp";
import {
  getPainting,
  getSimilarPaintings,
  publicPaintingSlugs,
  type Locale,
} from "@/services/catalog";
import { pageMetadata, sharingImage, jsonLdHtml, siteUrl } from "@/lib/seo";
import { getPaintingReviews } from "@/services/reviews";

type Props = { params: Promise<{ locale: string; slug: string }> };

// Painting pages are prerendered and revalidated by the `painting:{slug}` tag on every admin save.
export async function generateStaticParams() {
  const slugs = await publicPaintingSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const painting = await getPainting(slug, locale === "hi" ? "hi" : "en");
  if (!painting) return {};
  const description =
    painting.metaDescription ?? painting.description?.slice(0, 160) ?? painting.title;
  const cover = painting.images[0];
  return pageMetadata({
    locale,
    path: `/shop/${slug}`,
    title: painting.metaTitle ?? painting.title,
    description,
    image: cover ? sharingImage(cover.url, painting.title) : null,
  });
}

export default async function PaintingPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  setRequestLocale(raw);
  const locale: Locale = raw === "hi" ? "hi" : "en";
  const painting = await getPainting(slug, locale);
  if (!painting) notFound();

  const [t, ts, settings, related, reviews] = await Promise.all([
    getTranslations("painting"),
    getTranslations("shop"),
    getSettings(),
    getSimilarPaintings(painting.slug, painting.categorySlug, painting.price, locale),
    getPaintingReviews(painting.slug, painting.id),
  ]);
  const ratingText =
    reviews.average !== null
      ? t("reviewsSummary", { average: reviews.average.toFixed(1), count: reviews.count })
      : null;
  const url = `${siteUrl()}${locale === "hi" ? "/hi" : ""}/shop/${painting.slug}`;
  const message = t("whatsappMessage", { title: painting.title, url });
  const ask = whatsappHref(settings["site.whatsappNumber"], message);
  const artists = settings["certificate.artistNames"].replace(/^\[Sample\]\s*/, "");

  const facts: [string, string][] = [
    [t("size"), `${painting.size}${painting.sizeNote ? ` · ${painting.sizeNote}` : ""}`],
    [t("material"), painting.material],
    [t("frame"), painting.isFramed ? t("framed") : t("unframed")],
    ...(painting.weightGrams
      ? ([
          [
            t("weight"),
            `${(painting.weightGrams / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} kg`,
          ],
        ] as [string, string][])
      : []),
    ...(artists && !settings["certificate.artistNames"].startsWith("[Sample]")
      ? ([[t("artists"), artists]] as [string, string][])
      : []),
    [t("dispatch"), t("dispatchDays", { days: painting.dispatchDays })],
  ];

  // Product structured data, so Google can show price and availability.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: painting.title,
    image: painting.images.map((image) =>
      image.url.startsWith("/") ? `${siteUrl()}${image.url}` : image.url,
    ),
    description: painting.description ?? undefined,
    category: painting.category,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "INR",
      price: (painting.price / 100).toFixed(2),
      ...(painting.offerEndsAt ? { priceValidUntil: painting.offerEndsAt.slice(0, 10) } : {}),
      availability: painting.sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
    },
    // Approved buyer reviews (owner request 2026-10-18).
    ...(reviews.average !== null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: reviews.average.toFixed(1),
            reviewCount: reviews.count,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.items.slice(0, 5).map((review) => ({
            "@type": "Review",
            author: { "@type": "Person", name: review.name },
            datePublished: review.createdAt.slice(0, 10),
            reviewBody: review.body,
            reviewRating: { "@type": "Rating", ratingValue: review.rating, bestRating: 5 },
          })),
        }
      : {}),
  };

  return (
    <>
      <WhatsAppTopic message={message} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <div className="container py-6 md:py-10">
        <nav aria-label={t("breadcrumb")} className="mb-4 text-sm text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link href="/shop" className="hover:underline">
                {ts("title")}
              </Link>
            </li>
            <li aria-hidden>/</li>
            {painting.categoryParent ? (
              <>
                <li>
                  <Link
                    href={`/shop?category=${painting.categoryParent.slug}`}
                    className="hover:underline"
                  >
                    {painting.categoryParent.name}
                  </Link>
                </li>
                <li aria-hidden>/</li>
              </>
            ) : null}
            <li>
              <Link href={`/shop?category=${painting.categorySlug}`} className="hover:underline">
                {painting.category}
              </Link>
            </li>
          </ol>
        </nav>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12 [&>*]:min-w-0">
          <PaintingGallery
            images={
              painting.images.length > 0 ? painting.images : [{ url: "", alt: painting.title }]
            }
            sold={painting.sold ? t("sold") : undefined}
            title={painting.title}
          />

          <div className="space-y-6">
            <div className="space-y-3">
              <h1 className="text-secondary">{painting.title}</h1>
              {ratingText ? (
                <a
                  href="#reviews"
                  className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  <Star className="size-4 fill-current text-brand" aria-hidden />
                  {ratingText}
                </a>
              ) : null}
              <p className="flex flex-wrap items-center gap-3">
                <span className="font-sans text-3xl font-semibold tabular-nums text-primary">
                  {formatINR(painting.price)}
                </span>
                {painting.listPrice !== null && !painting.sold ? (
                  <>
                    <s className="text-lg tabular-nums text-muted-foreground">
                      <span className="sr-only">{t("regularPrice")} </span>
                      {formatINR(painting.listPrice)}
                    </s>
                    <span className="rounded-full bg-highlight px-3 py-0.5 text-sm font-semibold text-highlight-foreground">
                      {t("percentOff", { percent: percentOff(painting.listPrice, painting.price) })}
                    </span>
                  </>
                ) : null}
                <span
                  className={
                    painting.sold
                      ? "rounded-full bg-secondary px-3 py-0.5 text-sm font-semibold text-secondary-foreground"
                      : "rounded-full border border-success px-3 py-0.5 text-sm font-medium text-success"
                  }
                >
                  {painting.sold ? t("sold") : t("available")}
                </span>
              </p>
              {painting.offerEndsAt && !painting.sold ? (
                <p className="text-sm font-medium text-secondary">
                  {t("offerEnds", {
                    date: new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
                      timeZone: "Asia/Kolkata",
                      day: "numeric",
                      month: "long",
                      hour: "numeric",
                      minute: "2-digit",
                    }).format(new Date(painting.offerEndsAt)),
                  })}
                </p>
              ) : null}
            </div>

            {painting.sold ? (
              <div className="space-y-3 rounded-card border border-border bg-surface-muted p-4">
                <p className="text-sm">{t("soldNote")}</p>
                <Link
                  href={`/custom-order?like=${painting.slug}`}
                  className={buttonVariants({ size: "lg", className: "w-full sm:w-auto" })}
                >
                  {t("similar")}
                </Link>
              </div>
            ) : (
              <AddToCart paintingId={painting.id} />
            )}

            <div className="flex flex-wrap gap-2">
              {ask ? (
                <a
                  href={ask}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    size: "lg",
                    variant: painting.sold ? "outline" : "primary",
                    className: "flex-1 sm:flex-none",
                  })}
                >
                  <MessageCircle className="size-5" aria-hidden />
                  {t("askWhatsApp")}
                </a>
              ) : (
                <Link
                  href="/contact"
                  prefetch={false}
                  className={buttonVariants({
                    size: "lg",
                    variant: "outline",
                    className: "flex-1 sm:flex-none",
                  })}
                >
                  <MessageCircle className="size-5" aria-hidden />
                  {t("askWhatsApp")}
                </Link>
              )}
              <WishlistButton paintingId={painting.id} title={painting.title} variant="labelled" />
              <ShareButton
                title={painting.title}
                labels={{
                  share: t("share"),
                  copyLink: t("copyLink"),
                  copied: t("linkCopied"),
                  copyFailed: t("copyFailed"),
                }}
              />
            </div>

            <section
              aria-labelledby="facts"
              className="rounded-card border border-border bg-surface p-4"
            >
              <h2 id="facts" className="mb-3 font-sans text-base font-semibold">
                {t("details")}
              </h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                {facts.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <BadgeCheck
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  strokeWidth={1.5}
                  aria-hidden
                />
                {t("certificate")}
              </li>
              <li className="flex items-start gap-2">
                <RotateCcw
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  strokeWidth={1.5}
                  aria-hidden
                />
                <span>
                  {t("returns")}{" "}
                  <Link href="/returns-policy" className="underline underline-offset-2">
                    {t("returnsLink")}
                  </Link>
                </span>
              </li>
            </ul>

            {painting.description ? (
              <section aria-labelledby="about-painting" className="space-y-2">
                <h2 id="about-painting" className="font-sans text-base font-semibold">
                  {t("description")}
                </h2>
                <div className="space-y-3 leading-relaxed text-foreground/90">
                  {painting.description.split(/\n{2,}/).map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ) : null}

            {painting.tags.length > 0 ? (
              <ul aria-label={t("tags")} className="flex flex-wrap gap-2">
                {painting.tags.map((tag) => (
                  <li key={tag}>
                    <Link
                      href={`/shop?tag=${encodeURIComponent(tag)}`}
                      className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm text-primary transition-colors duration-micro hover:border-primary"
                    >
                      #{tag}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </div>

      {reviews.count > 0 ? (
        <Section title={t("reviewsTitle")} id="reviews" className="pt-4 md:pt-8">
          <PaintingReviewsList
            reviews={reviews}
            locale={locale}
            labels={{
              summary: t("reviewsCount", { count: reviews.count }),
              stars: (rating) => t("ratedStars", { rating }),
              verified: t("verifiedBuyer"),
              photo: t("reviewPhoto"),
            }}
          />
        </Section>
      ) : null}

      {/* "You may also like": same category first, then similar prices (services/catalog.ts). */}
      {related.length > 0 ? (
        <Section
          title={t("youMayLike")}
          intro={t("youMayLikeText")}
          link={{
            href: `/shop?category=${painting.categorySlug}`,
            label: t("more", { category: painting.category }),
          }}
          className="pt-4 md:pt-8"
        >
          <SimilarPaintings paintings={related} soldLabel={ts("sold")} />
        </Section>
      ) : null}
    </>
  );
}
