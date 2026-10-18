import { Quote, Star } from "lucide-react";
import { StoreImage } from "@/components/storefront/store-image";
import { cn } from "@/lib/utils";
import type { TestimonialEntry } from "@/services/catalog";

function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <p className="flex items-center gap-0.5 text-brand">
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={cn("size-4", index < rating ? "fill-current" : "text-border")}
          strokeWidth={1.5}
          aria-hidden
        />
      ))}
      <span className="sr-only">{label}</span>
    </p>
  );
}

/**
 * Home reviews (Admin > Testimonials). With a photo of the painting on the buyer's wall the card
 * leads with it ("In our buyers' homes", layout idea from memeraki.com); stars when given. A row
 * that swipes on phones, three columns from 768 px.
 */
export function BuyerReviews({
  items,
  starsLabel,
  label,
}: {
  items: readonly TestimonialEntry[];
  starsLabel: (rating: number) => string;
  /** Name of the swipe row; it takes keyboard focus so arrow keys can scroll it. */
  label: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="-mx-4 snap-x snap-mandatory overflow-x-auto px-4 pb-2 [scrollbar-width:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:mx-0 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex gap-4 md:grid md:grid-cols-3">
        {items.map((item) => (
          // `relative`: the stars' screen-reader text is absolutely positioned; it must be placed
          // inside the scrolling row, or it widens the whole page on phones.
          <li
            key={item.id}
            className="relative flex w-[82%] shrink-0 snap-start flex-col overflow-hidden rounded-card border border-border bg-surface md:w-auto"
          >
            {item.homePhotoUrl ? (
              <span className="relative block aspect-[4/3] bg-surface-muted">
                <StoreImage src={item.homePhotoUrl} alt="" sizes="(min-width: 768px) 33vw, 82vw" />
              </span>
            ) : null}
            <div className="flex flex-1 flex-col gap-3 p-5">
              {item.rating ? (
                <Stars rating={item.rating} label={starsLabel(item.rating)} />
              ) : (
                <Quote className="size-6 text-brand" strokeWidth={1.5} aria-hidden />
              )}
              <blockquote className="flex-1 text-base leading-relaxed">{item.quote}</blockquote>
              <div className="flex items-center gap-3">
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
                  {item.city ? <span className="text-muted-foreground">, {item.city}</span> : null}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
