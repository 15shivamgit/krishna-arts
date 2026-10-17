import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { searchParamsToObject } from "@/lib/pagination";
import { adminOrderQuerySchema } from "@/lib/validations/orders";
import { listAdminOrders } from "@/services/admin-orders";

export const GET = adminRoute(async ({ searchParams }) => {
  const page = await listAdminOrders(
    adminOrderQuerySchema.parse(searchParamsToObject(searchParams)),
  );
  return ok(page.items, page.meta);
});
