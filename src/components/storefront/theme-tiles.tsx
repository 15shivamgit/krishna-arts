import { ArrowRight } from "lucide-react";
import { StoreImage } from "@/components/storefront/store-image";
import { Link } from "@/i18n/navigation";
import type { CategoryTile } from "@/services/catalog";

const TILE_SIZES = "(min-width: 1024px) 25vw, 50vw";

/**
 * Home "Shop by theme" (layout idea from memeraki.com): one picture tile per theme with its name
 * on a maroon band, a last tile for custom paintings, and the price ranges as large chips below.
 * Server component; tiles are plain links.
 */
export function ThemeTiles({
  categories,
  countLabel,
  custom,
  priceTitle,
  prices,
}: {
  categories: readonly CategoryTile[];
  countLabel: (count: number) => string;
  custom: { title: string; text: string; image: string | null };
  priceTitle: string;
  prices: readonly { href: string; label: string }[];
}) {
  return (
    <div className="space-y-8">
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {categories.map((category) => (
          <li key={category.slug}>
            <Link
              href={`/shop?category=${category.slug}`}
              className="group relative block aspect-[4/3] overflow-hidden rounded-card border border-border bg-surface-muted"
            >
              <StoreImage
                src={category.image}
                alt=""
                sizes={TILE_SIZES}
                className="transition-transform duration-standard ease-smooth motion-reduce:transform-none md:group-hover:scale-[1.04]"
              />
              <span
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-[#4a1119]/95 via-[#4a1119]/25 to-transparent"
              />
              <span className="absolute inset-x-0 bottom-0 p-3 text-center text-white md:p-4">
                <span className="block font-heading text-lg font-semibold leading-tight md:text-xl">
                  {category.name}
                </span>
                <span className="mt-0.5 block text-xs text-white/85">
                  {countLabel(category.count)}
                </span>
              </span>
            </Link>
          </li>
        ))}
        <li>
          {/* Deep navy in both themes, like the "Meet the artists" band. */}
          <Link
            href="/custom-order"
            prefetch={false}
            className="group relative flex aspect-[4/3] flex-col items-center justify-center gap-2 overflow-hidden rounded-card border border-border bg-[#1e2347] p-4 text-center text-white"
          >
            {custom.image ? (
              <span className="relative block h-1/2 w-1/2">
                <StoreImage src={custom.image} alt="" sizes="160px" fit="contain" />
              </span>
            ) : null}
            <span className="font-heading text-lg font-semibold leading-tight text-[#f2d48a] md:text-xl">
              {custom.title}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-white/85 md:text-sm">
              {custom.text}
              <ArrowRight
                className="size-3.5 transition-transform duration-micro motion-reduce:transition-none md:group-hover:translate-x-0.5"
                aria-hidden
              />
            </span>
          </Link>
        </li>
      </ul>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <h3 className="shrink-0 font-sans text-base font-semibold text-secondary">{priceTitle}</h3>
        <ul className="flex flex-wrap gap-2 sm:gap-3">
          {prices.map((price) => (
            <li key={price.href}>
              <Link
                href={price.href}
                className="inline-flex min-h-11 items-center rounded-full border border-primary/40 bg-surface px-5 text-sm font-medium text-foreground transition-colors duration-micro hover:border-primary hover:bg-primary hover:text-primary-foreground"
              >
                {price.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
