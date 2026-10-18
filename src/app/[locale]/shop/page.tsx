import { Paintbrush } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShopFilters } from "@/components/storefront/shop-filters";
import { ShopResults } from "@/components/storefront/shop-results";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { SHOP_FILTER_KEYS, shopQuerySchema } from "@/lib/validations/catalog";
import { getCategories, getShopPage, type Locale } from "@/services/catalog";
import { pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "shop" });
  // Filtered views share the canonical /shop address.
  return pageMetadata({ locale, path: "/shop", title: t("title"), description: t("intro") });
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// Shop (07-pages.md): server-rendered from cached queries; filters live in the URL.
export default async function ShopPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  setRequestLocale(raw);
  const locale: Locale = raw === "hi" ? "hi" : "en";
  const search = await searchParams;
  const filters = Object.fromEntries(
    SHOP_FILTER_KEYS.map((key) => [key, first(search[key])]).filter(([, value]) => value),
  );
  const query = shopQuerySchema.parse(filters);
  const [t, th, page, categories] = await Promise.all([
    getTranslations("shop"),
    getTranslations("home"),
    getShopPage(query, locale),
    getCategories(locale),
  ]);
  // Same filters as a query string, for "Load more" and to reset the list when they change.
  const queryString = new URLSearchParams(
    Object.entries(query)
      .filter(
        ([key, value]) =>
          value !== undefined &&
          key !== "limit" &&
          key !== "cursor" &&
          !(key === "sort" && value === "newest"),
      )
      .map(([key, value]) => [key, String(value)]),
  ).toString();

  return (
    <div className="container py-8 md:py-12">
      <header className="mb-6 space-y-2">
        <h1 className="text-secondary">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
        {query.tag ? (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-surface-muted px-3 py-1 font-medium text-primary">
              #{query.tag}
            </span>
            <Link href="/shop" className="underline underline-offset-2">
              {t("allPaintings")}
            </Link>
          </p>
        ) : null}
      </header>

      <ShopFilters
        current={filters}
        categories={categories.map(({ slug, name, parentSlug }) => ({
          slug,
          name: parentSlug ? `— ${name}` : name,
        }))}
        labels={{
          search: t("search"),
          searchPlaceholder: t("searchPlaceholder"),
          filters: t("filters"),
          category: t("category"),
          allCategories: t("allCategories"),
          size: t("size"),
          anySize: t("anySize"),
          sizeSmall: t("sizeSmall"),
          sizeMedium: t("sizeMedium"),
          sizeLarge: t("sizeLarge"),
          price: t("price"),
          minPrice: t("minPrice"),
          maxPrice: t("maxPrice"),
          showSold: t("showSold"),
          sort: t("sort"),
          sortNewest: t("sortNewest"),
          sortPriceAsc: t("sortPriceAsc"),
          sortPriceDesc: t("sortPriceDesc"),
          clear: t("clear"),
        }}
      />

      {/* A heading between the page title and the card titles (h1 -> h2 -> h3). */}
      <h2
        className="mb-4 mt-6 font-sans text-sm font-normal text-muted-foreground"
        aria-live="polite"
      >
        {t("results", { count: page.meta.total ?? page.items.length })}
      </h2>

      {page.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border bg-surface px-6 py-14 text-center">
          <Paintbrush className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <h2 className="font-sans text-lg font-semibold">{t("emptyTitle")}</h2>
          <p className="max-w-sm text-sm text-muted-foreground">{t("emptyText")}</p>
          <Link
            href="/custom-order"
            prefetch={false}
            className={buttonVariants({ variant: "outline" })}
          >
            {th("customButton")}
          </Link>
        </div>
      ) : (
        <ShopResults
          key={queryString}
          initial={page.items}
          meta={page.meta}
          query={queryString}
          locale={locale}
          labels={{
            sold: t("sold"),
            loadMore: t("loadMore"),
            loading: t("loading"),
            loadError: t("loadError"),
          }}
        />
      )}
    </div>
  );
}
