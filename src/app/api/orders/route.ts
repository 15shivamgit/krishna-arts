import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { cursorQuerySchema, searchParamsToObject } from "@/lib/pagination";
import { listCustomerOrders } from "@/services/customer-orders";

// GET /api/orders?cursor=&limit=: the signed-in customer's own orders, newest first.
export const GET = userRoute(async ({ user, searchParams }) => {
  const page = await listCustomerOrders(
    user.id,
    cursorQuerySchema.parse(searchParamsToObject(searchParams)),
  );
  return ok(page.items, page.meta, { headers: { "cache-control": "private, no-store" } });
});
