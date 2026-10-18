import { BadgeCheck } from "lucide-react";
import { Stars } from "@/components/storefront/buyer-reviews";
import { StoreImage } from "@/components/storefront/store-image";
import type { PaintingReviews } from "@/services/reviews";

/**
 * Approved buyer reviews under a painting (owner request 2026-10-18): the average and count, then
 * each review with stars, words, the buyer's photo and "Asha D., Patna · Verified buyer".
 */
export function PaintingReviewsList({
  reviews,
  locale,
  labels,
}: {
  reviews: PaintingReviews;
  locale: "en" | "hi";
  labels: {
    summary: string;
    stars: (rating: number) => string;
    verified: string;
    photo: string;
  };
}) {
  const date = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    month: "long",
    year: "numeric",
  });
  return (
    <div className="space-y-6">
      {reviews.average !== null ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-sans text-4xl font-semibold tabular-nums text-secondary">
            {reviews.average.toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
          </span>
          <div className="space-y-0.5">
            <Stars rating={Math.round(reviews.average)} label={labels.stars(reviews.average)} />
            <p className="text-sm text-muted-foreground">{labels.summary}</p>
          </div>
        </div>
      ) : null}
      <ul className="grid gap-4 md:grid-cols-2">
        {reviews.items.map((review) => (
          <li
            key={review.id}
            className="relative flex flex-col gap-3 rounded-card border border-border bg-surface p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <Stars rating={review.rating} label={labels.stars(review.rating)} />
              <time dateTime={review.createdAt} className="text-xs text-muted-foreground">
                {date.format(new Date(review.createdAt))}
              </time>
            </div>
            <blockquote className="whitespace-pre-line break-words leading-relaxed">
              {review.body}
            </blockquote>
            {review.photoUrl ? (
              <span className="relative block aspect-[4/3] w-full max-w-xs overflow-hidden rounded-media bg-surface-muted">
                <StoreImage src={review.photoUrl} alt={labels.photo} sizes="320px" />
              </span>
            ) : null}
            <p className="mt-auto flex flex-wrap items-center gap-x-2 text-sm">
              <span className="font-semibold">
                {review.name}
                {review.city ? (
                  <span className="font-normal text-muted-foreground">, {review.city}</span>
                ) : null}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-success">
                <BadgeCheck className="size-4" aria-hidden />
                {labels.verified}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
