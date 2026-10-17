import { ArrowLeft, CalendarDays, ExternalLink, Newspaper } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BlogCtaBand } from "@/components/storefront/blog-cta";
import {
  BlogCard,
  blogDate,
  TypeBadge,
  type BlogCardLabels,
} from "@/components/storefront/blog-card";
import { BlogGallery } from "@/components/storefront/blog-gallery";
import { ShareButton } from "@/components/storefront/share-button";
import { StoreImage } from "@/components/storefront/store-image";
import { YouTubeEmbed } from "@/components/storefront/youtube-embed";
import { Link } from "@/i18n/navigation";
import { absoluteUrl, jsonLdHtml, pageMetadata, sharingImage, siteUrl } from "@/lib/seo";
import { getSiteInfo } from "@/lib/site-info";
import { cn } from "@/lib/utils";
import { getBlogPost, getRelatedBlogPosts, publicBlogSlugs, type Locale } from "@/services/blog";

type Props = { params: Promise<{ locale: string; slug: string }> };

// Posts are prerendered and revalidated by the `blog:{slug}` tag on every admin save.
export async function generateStaticParams() {
  const posts = await publicBlogSlugs();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = await getBlogPost(slug, locale === "hi" ? "hi" : "en");
  if (!post) return {};
  return pageMetadata({
    locale,
    path: `/blog/${slug}`,
    title: post.metaTitle ?? post.title,
    description: post.metaDescription ?? post.excerpt,
    image: post.cover ? sharingImage(post.cover, post.title) : null,
    type: "article",
  });
}

// One blog post (07-pages.md, Blog): type, date and source, the video or the cover photo, the
// text, a photo gallery, the newspaper link, more posts and a way to the shop.
export default async function BlogPostPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  setRequestLocale(raw);
  const locale: Locale = raw === "hi" ? "hi" : "en";
  const post = await getBlogPost(slug, locale);
  if (!post) notFound();
  const [t, tp, site, related] = await Promise.all([
    getTranslations("blog"),
    getTranslations("painting"),
    getSiteInfo(locale),
    getRelatedBlogPosts(post.slug, post.type, locale),
  ]);

  const labels: BlogCardLabels = {
    types: {
      STORY: t("STORY"),
      PHOTOS: t("PHOTOS"),
      VIDEO: t("VIDEO"),
      NEWSPAPER: t("NEWSPAPER"),
    },
    readMore: t("readMore"),
    watch: t("watch"),
    featured: t("featured"),
    photoCount: (count) => t("photoCount", { count }),
  };
  // With a video, the video is the hero and every photo goes to the gallery; otherwise the first
  // photo is the hero.
  const hero = post.videoId ? null : (post.images[0] ?? null);
  const gallery = post.videoId ? post.images : post.images.slice(1);
  const newspaper = post.type === "NEWSPAPER";
  const url = `${siteUrl()}${locale === "hi" ? "/hi" : ""}/blog/${post.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: locale === "hi" && !post.englishOnly ? "hi-IN" : "en-IN",
    mainEntityOfPage: url,
    ...(post.cover ? { image: [absoluteUrl(post.cover)] } : {}),
    ...(post.excerpt ? { description: post.excerpt } : {}),
    author: { "@type": "Organization", name: site.name, url: siteUrl() },
    publisher: {
      "@type": "Organization",
      name: site.name,
      logo: { "@type": "ImageObject", url: absoluteUrl(site.logoFullUrl) },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <article className="pb-12 md:pb-16">
        <header className="border-b border-border bg-surface-muted">
          <div className="container max-w-4xl py-8 md:py-12">
            <Link
              href="/blog"
              className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden />
              {t("back")}
            </Link>
            <TypeBadge
              type={post.type}
              label={labels.types[post.type]}
              className="mt-3 border border-brand/40 bg-surface text-accent"
            />
            <h1 className="mt-3 text-secondary">{post.title}</h1>
            {post.excerpt ? (
              <p className="mt-3 max-w-3xl text-lg text-muted-foreground">{post.excerpt}</p>
            ) : null}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden />
                <time dateTime={post.publishedAt}>{blogDate(post.publishedAt, locale)}</time>
              </span>
              {post.sourceName ? (
                <span className="inline-flex items-center gap-1.5">
                  <Newspaper className="size-4" aria-hidden />
                  {t("source", { name: post.sourceName })}
                </span>
              ) : null}
              <ShareButton
                title={post.title}
                labels={{
                  share: tp("share"),
                  copyLink: tp("copyLink"),
                  copied: tp("linkCopied"),
                  copyFailed: tp("copyFailed"),
                }}
              />
            </div>
          </div>
        </header>

        <div className="container max-w-4xl space-y-10 pt-8 md:pt-10">
          {post.videoId ? (
            <YouTubeEmbed
              id={post.videoId}
              title={post.title}
              playLabel={t("playVideo", { title: post.title })}
            />
          ) : hero ? (
            <figure
              className={cn(
                "relative overflow-hidden rounded-card border border-border bg-surface-muted",
                newspaper ? "aspect-[4/5] sm:aspect-[4/3]" : "aspect-[16/10]",
              )}
            >
              <StoreImage
                src={hero.url}
                alt={hero.alt}
                sizes="(min-width: 1024px) 56rem, 100vw"
                priority
                fit={newspaper ? "contain" : "cover"}
              />
            </figure>
          ) : null}

          {post.paragraphs.length > 0 ? (
            <div className="mx-auto max-w-2xl space-y-5 text-base leading-relaxed text-foreground md:text-lg">
              {post.englishOnly ? (
                <p className="rounded-card bg-surface-muted px-4 py-2 text-sm text-muted-foreground">
                  {t("englishOnly")}
                </p>
              ) : null}
              {post.paragraphs.map((paragraph, index) => (
                <p
                  key={index}
                  className={cn(
                    "whitespace-pre-line",
                    index === 0 &&
                      locale === "en" &&
                      "first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-heading first-letter:text-5xl first-letter:leading-none first-letter:text-secondary",
                  )}
                >
                  {paragraph}
                </p>
              ))}
            </div>
          ) : null}

          {gallery.length > 0 ? (
            <section aria-labelledby="gallery-title" className="space-y-4">
              <h2 id="gallery-title" className="font-sans text-xl font-semibold">
                {t("gallery")}
              </h2>
              <BlogGallery
                images={gallery}
                labels={{
                  open: t.raw("openImage") as string,
                  close: t("closeImage"),
                  prev: t("prevPhoto"),
                  next: t("nextPhoto"),
                }}
              />
            </section>
          ) : null}

          {post.sourceUrl ? (
            <aside className="mx-auto flex max-w-2xl flex-col gap-3 rounded-card border border-brand/40 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
              <span className="inline-flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-highlight text-highlight-foreground">
                  <Newspaper className="size-5" aria-hidden />
                </span>
                <span className="font-medium">
                  {post.sourceName ? t("source", { name: post.sourceName }) : t("readOriginal")}
                </span>
              </span>
              <a
                href={post.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("readOriginal")}
                <ExternalLink className="size-4" aria-hidden />
              </a>
            </aside>
          ) : null}
        </div>

        {related.length > 0 ? (
          <section aria-labelledby="more-title" className="container mt-14 md:mt-20">
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 id="more-title" className="text-secondary">
                {t("more")}
              </h2>
              <Link href="/blog" className="text-sm font-medium text-primary hover:underline">
                {t("back")} →
              </Link>
            </div>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <li key={item.slug}>
                  <BlogCard post={item} labels={labels} locale={locale} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
      <BlogCtaBand />
    </>
  );
}
