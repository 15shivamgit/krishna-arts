import { z } from "zod";
import type { PageMeta } from "@/lib/api-response";

// Cursor pagination helpers (docs/specs/12-backend-conventions.md): fetch limit + 1 rows,
// the extra row only tells us whether there is another page.

export const ADMIN_PAGE_SIZE = 20;

export const cursorQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(ADMIN_PAGE_SIZE),
});

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

export function toPage<T extends { id: string }>(rows: T[], limit: number): Page<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return { items, meta: { hasMore, nextCursor: hasMore && last ? last.id : null } };
}

/** Prisma args for fetching one page: `take: limit + 1`, plus cursor and skip when continuing. */
export function pageArgs(query: { cursor?: string | undefined; limit: number }) {
  return {
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  };
}

/** Turns URLSearchParams into a plain object, keeping the first value of repeated keys. */
export function searchParamsToObject(params: URLSearchParams): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of params) {
    if (!(key in result) && value !== "") result[key] = value;
  }
  return result;
}
