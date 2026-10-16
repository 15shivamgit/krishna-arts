import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { verifyPaymentSchema } from "@/lib/validations/checkout";
import { outcomeNumber, verifyBrowserPayment } from "@/services/payments";

// POST /api/payments/razorpay/verify: the browser forwards Razorpay's signed result. Only a valid
// HMAC for exactly this order and payment id marks anything paid; the amount comes from our record.
export const POST = userRoute(async ({ request, user }) => {
  await enforceRateLimit(user.id, RATE_LIMITS.checkout);
  const input = verifyPaymentSchema.parse(await readJson(request));
  const outcome = await verifyBrowserPayment(
    {
      razorpayOrderId: input.razorpay_order_id,
      razorpayPaymentId: input.razorpay_payment_id,
      signature: input.razorpay_signature,
    },
    user.id,
  );
  // `orderNumber` is the order number, or the request number for a custom painting payment.
  return ok({ orderNumber: outcomeNumber(outcome), target: outcome.target, outcome: outcome.kind });
});
