// The one rule for what a painting costs right now (owner request 2026-10-18). The storefront,
// the cart and checkout all use it, so they always agree. Money is paise.

export interface OfferFields {
  price: number;
  offerPrice: number | null;
  offerStartsAt: Date | null;
  offerEndsAt: Date | null;
}

/** An offer counts when it is below the price and `now` is inside its dates (either may be open). */
export function isOfferActive(painting: OfferFields, now: Date = new Date()): boolean {
  const { price, offerPrice, offerStartsAt, offerEndsAt } = painting;
  if (offerPrice === null || offerPrice <= 0 || offerPrice >= price) return false;
  if (offerStartsAt && now < offerStartsAt) return false;
  if (offerEndsAt && now >= offerEndsAt) return false;
  return true;
}

/** What the painting costs now: the offer price while the offer runs, else the price. */
export function effectivePrice(painting: OfferFields, now: Date = new Date()): number {
  return isOfferActive(painting, now) ? painting.offerPrice! : painting.price;
}

/** Whole percent saved, rounded down so the badge never overstates it (₹7,000 → ₹5,999 = 14%). */
export function percentOff(listPrice: number, salePrice: number): number {
  if (listPrice <= 0 || salePrice >= listPrice) return 0;
  return Math.floor(((listPrice - salePrice) * 100) / listPrice);
}
