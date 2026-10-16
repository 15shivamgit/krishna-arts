import { z } from "zod";
import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { revalidateDashboard, revalidatePaintings } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { cancelCustomerOrder } from "@/services/customer-orders";

const schema = z.strictObject({ reason: z.string().trim().max(200).optional() });

// POST /api/orders/[orderNumber]/cancel { reason? }: the customer cancels their own order before
// it is packed (unpaid, or paid and not yet packed). The paintings go back on sale.
export const POST = userRoute<{ orderNumber: string }>(async ({ request, params, user }) => {
  const { reason } = schema.parse(await readJson(request));
  const result = await cancelCustomerOrder(user.id, params.orderNumber, reason || null);
  revalidatePaintings(result.slugs);
  revalidateDashboard();
  return ok({ cancelled: true, refund: result.refund });
});
