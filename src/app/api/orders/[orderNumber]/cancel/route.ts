import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { revalidateDashboard, revalidatePaintings } from "@/lib/cache";
import { cancelOwnUnpaidOrder } from "@/services/checkout";

// POST /api/orders/[orderNumber]/cancel: the customer cancels their own order. Phase 7 allows it
// only before payment (the paintings go back on sale); Phase 8 adds paid orders before packing.
export const POST = userRoute<{ orderNumber: string }>(async ({ params, user }) => {
  const result = await cancelOwnUnpaidOrder(user.id, params.orderNumber);
  revalidatePaintings(result.slugs);
  revalidateDashboard();
  return ok({ cancelled: true });
});
