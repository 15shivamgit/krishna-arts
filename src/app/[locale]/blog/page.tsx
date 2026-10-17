import { ChevronLeft, ChevronRight, Newspaper } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BlogCtaBand } from "@/components/storefront/blog-cta";
import {
  BLOG_TYPE_ICONS,
  BlogCard,
  FeaturedBlogCard,
  type BlogCardLabels,
} from "@/components/storefront/blog-card";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { getSettings, localized } from "@/lib/settings";
import { getSiteInfo } from "@/lib/site-info";
import { cn } from "@/lib/utils";
import { BLOG_FILTERS, type BlogFilter, type BlogType } from "@/lib/validations/blog";
import { getBlogPage, type Locale } from "@/services/blog";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function readQuery(search: Record<string, string | string[] | undefined>) {
  const raw = first(search.type);
  const filter = BLOG_FILTERS.includes(raw as BlogFilter) ? (raw as BlogFilter) : null;
  const page = Math.min(Math.max(Number.parseInt(first(search.page) ?? "1", 10) || 1, 1), 500);
  return { filter, page };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { page } = readQuery(await searchParams);
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: "blog" }),
    getSettings(),
  ]);
  const meta = await pageMetadata({
    locale,
    path: "/blog",
    title: t("title"),
    description: localized(settings["blog.intro"], locale),
  });
  // Older pages and filtered views point Google to the main Blog page.
  return page > 1 ? { ...meta, robots: { index: false, follow: true } } : meta;
}

const FILTER_LABEL: Record<BlogFilter, string> = {
  story: "filterStory",
  photos: "filterPhotos",
  video: "filterVideo",
  newspaper: "filterNewspaper",
};

// Blog (07-pages.md): a featured story on top, filters (stories, photos, videos, newspaper), a
// grid of cards and Older / Newer pages. Reads are cached by the `blog` tag.
export default async function BlogPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  setRequestLocale(raw);
  const locale: Locale = raw === "hi" ? "hi" : "en";
  const { filter, page } = readQuery(await searchParams);
  const [t, settings, site, data] = await Promise.all([
    getTranslations("blog"),
    getSettings(),
    getSiteInfo(locale),
    getBlogPage(filter, page, locale),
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
  const href = (next: { filter?: BlogFilter | null; page?: number }) => {
    const query: Record<string, string> = {};
    const type = next.filter === undefined ? filter : next.filter;
    if (type) query.type = type;
    if (next.page && next.page > 1) query.page = String(next.page);
    return { pathname: "/blog", query };
  };
  const chips: { key: BlogFilter | null; label: string; count: number; type?: BlogType }[] = [
    { key: null, label: t("all"), count: data.counts.all },
    ...BLOG_FILTERS.map((key) => ({
      key,
      label: t(FILTER_LABEL[key]),
      count: data.counts[key],
      type: key.toUpperCase() as BlogType,
    })),
  ].filter((chip) => chip.key === null || chip.count > 0 || chip.key === filter);
  const instagram = site.social.find((item) => item.label === "Instagram");
  const empty = !data.featured && data.items.length === 0;

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface-muted">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-brand/15 blur-3xl"
        />
        <div className="container relative py-10 md:py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 max-w-3xl text-secondary">{t("heading")}</h1>
          <span aria-hidden className="mt-4 block h-0.5 w-16 bg-brand" />
          <p className="mt-4 max-w-2xl text-muted-foreground md:text-lg">
            {localized(settings["blog.intro"], locale)}
          </p>
        </div>
      </section>

      <div className="container py-8 md:py-12">
        {data.counts.all > 0 ? (
          <nav aria-label={t("filters")} className="-mx-4 mb-8 overflow-x-auto px-4">
            <ul className="flex w-max gap-2">
              {chips.map((chip) => {
                const active = chip.key === filter;
                const Icon = chip.type ? BLOG_TYPE_ICONS[chip.type] : null;
                return (
                  <li key={chip.key ?? "all"}>
                    <Link
                      href={href({ filter: chip.key, page: 1 })}
                      aria-current={active ? "page" : undefined}
                      scroll={false}
                      className={cn(
                        "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors duration-micro",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface hover:border-primary/60",
                      )}
                    >
                      {Icon ? <Icon className="size-4" aria-hidden /> : null}
                      {chip.label}
                      <span
                        className={cn(
                          "rounded-full px-1.5 text-xs tabular-nums",
                          active ? "bg-primary-foreground/20" : "bg-surface-muted",
                        )}
                      >
                        {chip.count}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}

        {empty ? (
          <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border bg-surface px-6 py-16 text-center">
            <Newspaper className="size-9 text-muted-foreground" strokeWidth={1.5} aria-hidden />
            <h2 className="font-sans text-lg font-semibold">{t("empty")}</h2>
            <p className="max-w-sm text-sm text-muted-foreground">{t("emptyText")}</p>
            {instagram ? (
              <a
                href={instagram.href}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline" })}
              >
                Instagram
              </a>
            ) : null}
          </div>
        ) : (
          <div className="space-y-10">
            {data.featured ? (
              <FeaturedBlogCard post={data.featured} labels={labels} locale={locale} />
            ) : null}
            {data.items.length > 0 ? (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((post) => (
                  <li key={post.slug}>
                    <BlogCard post={post} labels={labels} locale={locale} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}

        {data.pages > 1 ? (
          <nav
            aria-label={t("pageOf", { page: data.page, pages: data.pages })}
            className="mt-10 flex flex-wrap items-center justify-between gap-3"
          >
            {data.page > 1 ? (
              <Link
                href={href({ page: data.page - 1 })}
                className={buttonVariants({ variant: "outline" })}
              >
                <ChevronLeft className="size-4" aria-hidden />
                {t("newer")}
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted-foreground">
              {t("pageOf", { page: data.page, pages: data.pages })}
            </span>
            {data.page < data.pages ? (
              <Link
                href={href({ page: data.page + 1 })}
                className={buttonVariants({ variant: "outline" })}
              >
                {t("older")}
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </div>

      <BlogCtaBand />
    </>
  );
}
