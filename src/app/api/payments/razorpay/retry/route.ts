import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { orderNumberSchema } from "@/lib/validations/checkout";
import { retryPayment } from "@/services/checkout";

// POST /api/payments/razorpay/retry { orderNumber }: "Pay now" for the customer's own unpaid order
// under 30 minutes old. The amount is the stored order total.
export const POST = userRoute(async ({ request, user }) => {
  await enforceRateLimit(user.id, RATE_LIMITS.checkout);
  const { orderNumber } = orderNumberSchema.parse(await readJson(request));
  return ok(await retryPayment(user.id, orderNumber));
});
