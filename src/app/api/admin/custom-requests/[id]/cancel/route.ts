import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateDashboard } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { customCancelSchema } from "@/lib/validations/orders";
import { cancelCustomRequest, getAdminCustomRequest } from "@/services/admin-custom-requests";

export const POST = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const input = customCancelSchema.parse(await readJson(request));
  const result = await cancelCustomRequest(params.id, input, admin.id);
  revalidateDashboard();
  return ok({ ...(await getAdminCustomRequest(params.id)), refundNeeded: result.paid > 0 });
});
