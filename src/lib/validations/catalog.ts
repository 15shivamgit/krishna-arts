import { z } from "zod";
import { normalizeTag } from "@/lib/tags";

// Shop filters and sort (07-pages.md, Shop). Everything is optional and forgiving: a bad value
// in a shared link is ignored instead of breaking the page.

export const SHOP_PAGE_SIZE = 12;
export const SORTS = ["newest", "price-asc", "price-desc"] as const;
export type ShopSort = (typeof SORTS)[number];

const loose = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);

const rupees = loose(z.coerce.number().int().min(0).max(10_000_000));

export const shopQuerySchema = z.object({
  search: loose(z.string().trim().max(80)).transform((value) => value || undefined),
  category: loose(
    z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9-]+$/),
  ),
  /** A hashtag without "#" (lib/tags.ts), e.g. "diwali". */
  tag: loose(z.string().trim().max(40).transform(normalizeTag)).transform(
    (value) => value || undefined,
  ),
  size: loose(z.enum(["small", "medium", "large"])),
  minPrice: rupees,
  maxPrice: rupees,
  /** "1" = also show sold paintings (default: available only). */
  sold: loose(z.enum(["1"])),
  sort: z.enum(SORTS).catch("newest").default("newest"),
  cursor: loose(z.string().trim().min(1).max(40)),
  limit: z.coerce.number().int().min(1).max(48).catch(SHOP_PAGE_SIZE).default(SHOP_PAGE_SIZE),
});

export type ShopQuery = z.output<typeof shopQuerySchema>;

export { SHOP_FILTER_KEYS } from "@/lib/shop-filters";
