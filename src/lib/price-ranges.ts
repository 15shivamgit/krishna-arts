// "Shop by price" ranges in rupees, used by the header Shop menu and the home page. Both shop
// filters are inclusive (gte / lte), so each range ends one rupee before the next one starts.

export interface PriceRange {
  /** Inclusive lower bound in rupees; undefined = from ₹0. */
  min?: number;
  /** Inclusive upper bound in rupees; undefined = no upper limit. */
  max?: number;
}

const BOUNDS = [10_000, 25_000, 1_00_000] as const;

export const PRICE_RANGES: readonly PriceRange[] = [
  { max: BOUNDS[0] - 1 },
  { min: BOUNDS[0], max: BOUNDS[1] - 1 },
  { min: BOUNDS[1], max: BOUNDS[2] - 1 },
  { min: BOUNDS[2] },
];

/** Shop link with the range's filters, e.g. /shop?minPrice=10000&maxPrice=24999. */
export function priceRangeHref(range: PriceRange): string {
  const query = new URLSearchParams();
  if (range.min !== undefined) query.set("minPrice", String(range.min));
  if (range.max !== undefined) query.set("maxPrice", String(range.max));
  return `/shop?${query}`;
}

/**
 * Which label a range needs and its amounts in paise (for formatINR): "under" shows the next
 * range's start (₹10,000 rather than ₹9,999), "above" shows its start.
 */
export function priceRangeLabel(
  range: PriceRange,
):
  | { kind: "under"; amount: number }
  | { kind: "between"; from: number; to: number }
  | { kind: "above"; amount: number } {
  if (range.min === undefined) return { kind: "under", amount: ((range.max ?? 0) + 1) * 100 };
  if (range.max === undefined) return { kind: "above", amount: range.min * 100 };
  return { kind: "between", from: range.min * 100, to: (range.max + 1) * 100 };
}
