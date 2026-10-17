import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateDashboard } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { customQuoteSchema } from "@/lib/validations/orders";
import { getAdminCustomRequest, sendQuote } from "@/services/admin-custom-requests";

// Sends the quote (or an updated one) and emails the customer.
export const POST = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  await sendQuote(params.id, customQuoteSchema.parse(await readJson(request)), admin.id);
  revalidateDashboard();
  return ok(await getAdminCustomRequest(params.id));
});
