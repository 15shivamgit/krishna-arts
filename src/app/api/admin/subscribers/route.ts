import { z } from "zod";
import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { cursorQuerySchema, searchParamsToObject } from "@/lib/pagination";
import { listSubscribers } from "@/services/newsletter";

const querySchema = cursorQuerySchema.extend({ search: z.string().trim().max(100).optional() });

// GET /api/admin/subscribers?search=&cursor=&limit=
export const GET = adminRoute(async ({ searchParams }) => {
  const page = await listSubscribers(querySchema.parse(searchParamsToObject(searchParams)));
  return ok(page.items, page.meta);
});
