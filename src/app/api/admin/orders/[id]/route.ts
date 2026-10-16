import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateDashboard } from "@/lib/cache";
import { readJson } from "@/lib/request";
import {
  internalNoteSchema,
  orderCourierSchema,
  orderStatusSchema,
} from "@/lib/validations/orders";
import {
  addOrderNote,
  changeOrderStatus,
  getAdminOrder,
  updateOrderCourier,
} from "@/services/admin-orders";

export const GET = adminRoute<{ id: string }>(async ({ params }) =>
  ok(await getAdminOrder(params.id)),
);

// One of: a status change { from, to, courierName?, trackingNumber?, note? }, a courier fix
// { courierName, trackingNumber }, or an internal note { note }.
export const PATCH = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const body = (await readJson(request)) as Record<string, unknown> | null;
  const has = (key: string) => body !== null && typeof body === "object" && key in body;
  if (has("to")) {
    await changeOrderStatus(params.id, orderStatusSchema.parse(body), admin.id);
  } else if (has("courierName") || has("trackingNumber")) {
    await updateOrderCourier(params.id, orderCourierSchema.parse(body), admin.id);
  } else {
    await addOrderNote(params.id, internalNoteSchema.parse(body).note, admin.id);
  }
  revalidateDashboard();
  return ok(await getAdminOrder(params.id));
});
