import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { revalidateDashboard, revalidatePaintings } from "@/lib/cache";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { placeOrderSchema } from "@/lib/validations/checkout";
import { placeOrder } from "@/services/checkout";

// POST /api/checkout/place-order { addressId, expectedTotal, idempotencyKey, note? } -> the order
// (PENDING, paintings reserved) and a Razorpay order for the browser to open.
export const POST = userRoute(async ({ request, user }) => {
  await enforceRateLimit(user.id, RATE_LIMITS.checkout);
  const input = placeOrderSchema.parse(await readJson(request));
  const started = await placeOrder(user.id, input);
  // Reserved paintings show as sold until the payment fails or the order is cancelled.
  revalidatePaintings();
  revalidateDashboard();
  return ok(started, undefined, { status: 201 });
});
