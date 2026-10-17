import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateDashboard } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { markRefundedSchema } from "@/lib/validations/orders";
import { getAdminOrder, markOrderRefunded } from "@/services/admin-orders";

// After the refund was made by hand in the Razorpay dashboard (05-integrations.md).
export const POST = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const { note } = markRefundedSchema.parse(await readJson(request));
  await markOrderRefunded(params.id, note, admin.id);
  revalidateDashboard();
  return ok(await getAdminOrder(params.id));
});
