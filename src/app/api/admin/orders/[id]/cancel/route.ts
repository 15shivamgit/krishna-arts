import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidatePaintings } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { orderCancelSchema } from "@/lib/validations/orders";
import { cancelAdminOrder, getAdminOrder } from "@/services/admin-orders";

// Cancels a PLACED or PACKED order and returns its paintings to stock (they show as available).
export const POST = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const input = orderCancelSchema.parse(await readJson(request));
  const result = await cancelAdminOrder(params.id, input, admin.id);
  const order = await getAdminOrder(params.id);
  revalidatePaintings(order.lines.map((line) => line.slug));
  return ok({ ...order, refundNeeded: result.paid });
});
