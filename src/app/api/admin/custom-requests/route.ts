import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { searchParamsToObject } from "@/lib/pagination";
import { adminCustomQuerySchema } from "@/lib/validations/orders";
import { listAdminCustomRequests } from "@/services/admin-custom-requests";

export const GET = adminRoute(async ({ searchParams }) => {
  const query = adminCustomQuerySchema.parse(searchParamsToObject(searchParams));
  const page = await listAdminCustomRequests(query);
  return ok(page.items, page.meta);
});
