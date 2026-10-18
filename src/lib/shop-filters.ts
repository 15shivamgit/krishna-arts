// Kept apart from validations/catalog.ts so the Shop's filter component does not pull Zod into
// the browser (14-performance-and-motion.md, JS budget).

/** The Shop filters that live in the URL (everything but paging). */
export const SHOP_FILTER_KEYS = [
  "search",
  "category",
  "tag",
  "size",
  "minPrice",
  "maxPrice",
  "sold",
  "sort",
] as const;
