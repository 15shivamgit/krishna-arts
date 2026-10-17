import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateDashboard } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { customStatusSchema, internalNoteSchema } from "@/lib/validations/orders";
import {
  addCustomNote,
  changeCustomStatus,
  getAdminCustomRequest,
} from "@/services/admin-custom-requests";

export const GET = adminRoute<{ id: string }>(async ({ params }) =>
  ok(await getAdminCustomRequest(params.id)),
);

// A status step { from, to, courierName?, trackingNumber?, note? } or an internal note { note }.
export const PATCH = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const body = (await readJson(request)) as Record<string, unknown> | null;
  if (body !== null && typeof body === "object" && "to" in body) {
    await changeCustomStatus(params.id, customStatusSchema.parse(body), admin.id);
  } else {
    await addCustomNote(params.id, internalNoteSchema.parse(body).note, admin.id);
  }
  revalidateDashboard();
  return ok(await getAdminCustomRequest(params.id));
});
