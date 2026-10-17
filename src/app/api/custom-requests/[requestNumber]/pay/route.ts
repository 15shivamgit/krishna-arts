import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { customPaySchema } from "@/lib/validations/custom";
import { startCustomPayment } from "@/services/custom-requests";

// POST /api/custom-requests/[requestNumber]/pay { expectedAmount }: a Razorpay order for what is
// due now (advance, full price or balance), computed on the server. Completed by
// /api/payments/razorpay/verify or the webhook, like orders.
export const POST = userRoute<{ requestNumber: string }>(async ({ request, params, user }) => {
  await enforceRateLimit(user.id, RATE_LIMITS.checkout);
  const { expectedAmount } = customPaySchema.parse(await readJson(request));
  return ok(await startCustomPayment(user.id, params.requestNumber, expectedAmount));
});
