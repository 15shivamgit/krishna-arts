import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { getCustomerOrder } from "@/services/customer-orders";

// GET /api/orders/[orderNumber]: one of the customer's own orders; anyone else's is a 404.
export const GET = userRoute<{ orderNumber: string }>(async ({ user, params }) => {
  const order = await getCustomerOrder(user.id, params.orderNumber);
  if (!order) throw new AppError("NOT_FOUND", "Order not found.");
  return ok(order, undefined, { headers: { "cache-control": "private, no-store" } });
});
