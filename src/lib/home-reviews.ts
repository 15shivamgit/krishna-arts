// Home reviews section (owner request 2026-10-18): the owners' testimonials and approved buyer
// reviews share one row of up to 6 cards. The newest buyer reviews come first (up to 3), then the
// testimonials in the owners' order, then more buyer reviews if there is still room.

export const HOME_REVIEWS_LIMIT = 6;
const REVIEWS_FIRST = 3;

export function mergeHomeReviews<T>(
  reviews: readonly T[],
  testimonials: readonly T[],
  limit = HOME_REVIEWS_LIMIT,
): T[] {
  const first = reviews.slice(0, REVIEWS_FIRST);
  return [...first, ...testimonials, ...reviews.slice(first.length)].slice(0, limit);
}
