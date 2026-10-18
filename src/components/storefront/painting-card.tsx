import { useTranslations } from "next-intl";
import { WishlistButton } from "@/components/account/wishlist-button";
import { StoreImage } from "@/components/storefront/store-image";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";
import { percentOff } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { PaintingCard as Card } from "@/services/catalog";

const CARD_SIZES = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";

/**
 * Shop card (09-design.md): 4:5 picture, title, price, "Sold" badge; while an offer runs a gold
 * "N% off" badge and the regular price struck through. On desktop the card lifts
 * 4 px and the picture zooms to 1.04 on hover (transform only, 14-performance-and-motion.md).
 */
export function PaintingCard({
  painting,
  soldLabel,
  priority = false,
}: {
  painting: Card;
  soldLabel: string;
  priority?: boolean;
}) {
  const t = useTranslations("painting");
  const onOffer = painting.listPrice !== null && !painting.sold;
  return (
    // The heart sits beside the link (a button inside a link is not allowed), over the picture.
    <div className="relative">
      {/* No prefetch: a grid would download every painting page (about 25 KB each) on mobile data;
        painting pages are static, so a tap still opens quickly. */}
      <Link
        href={`/shop/${painting.slug}`}
        prefetch={false}
        className="group block rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-card border border-border bg-surface-muted transition-[transform,box-shadow] duration-standard ease-smooth motion-reduce:transform-none md:group-hover:-translate-y-1 md:group-hover:shadow-lg">
          <StoreImage
            src={painting.image}
            alt={painting.imageAlt}
            sizes={CARD_SIZES}
            priority={priority}
            className={cn(
              "transition-transform duration-standard ease-smooth motion-reduce:transform-none md:group-hover:scale-[1.04]",
              painting.sold && "grayscale-[35%]",
            )}
          />
          {painting.sold ? (
            <span className="absolute left-2 top-2 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground shadow">
              {soldLabel}
            </span>
          ) : onOffer ? (
            <span className="absolute left-2 top-2 rounded-full bg-highlight px-2.5 py-0.5 text-xs font-semibold text-highlight-foreground shadow">
              {t("percentOff", { percent: percentOff(painting.listPrice!, painting.price) })}
            </span>
          ) : null}
        </div>
        <div className="mt-3 space-y-1 px-0.5">
          <h3 className="line-clamp-2 font-sans text-sm font-medium leading-snug text-foreground md:text-base">
            {painting.title}
          </h3>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span
              className={cn(
                "font-semibold tabular-nums",
                painting.sold ? "text-muted-foreground line-through decoration-1" : "text-primary",
              )}
            >
              {formatINR(painting.price)}
            </span>
            {onOffer ? (
              <s className="text-xs tabular-nums text-muted-foreground">
                <span className="sr-only">{t("regularPrice")} </span>
                {formatINR(painting.listPrice!)}
              </s>
            ) : null}
            <span className="text-xs text-muted-foreground">{painting.size}</span>
          </p>
        </div>
      </Link>
      <WishlistButton
        paintingId={painting.id}
        title={painting.title}
        className="absolute right-2 top-2"
      />
    </div>
  );
}

export function PaintingGrid({
  paintings,
  soldLabel,
  priorityCount = 0,
}: {
  paintings: Card[];
  soldLabel: string;
  /** The first cards above the fold load eagerly (largest paint). */
  priorityCount?: number;
}) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
      {paintings.map((painting, index) => (
        <li key={painting.id}>
          <PaintingCard
            painting={painting}
            soldLabel={soldLabel}
            priority={index < priorityCount}
          />
        </li>
      ))}
    </ul>
  );
}
