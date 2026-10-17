import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { paymentFailedSchema } from "@/lib/validations/checkout";
import { getPrisma } from "@/lib/prisma";
import { recordPaymentFailure } from "@/services/payments";

// POST /api/payments/razorpay/failed: informational. It can only move the customer's own PENDING
// attempt to FAILED and never changes the order, so "Pay now" keeps working.
export const POST = userRoute(async ({ request, user }) => {
  const input = paymentFailedSchema.parse(await readJson(request));
  const owned = await getPrisma().payment.count({
    where: {
      razorpayOrderId: input.razorpay_order_id,
      OR: [{ order: { userId: user.id } }, { customRequest: { userId: user.id } }],
    },
  });
  if (owned === 0) return ok({ recorded: false });
  return ok(
    await recordPaymentFailure({
      razorpayOrderId: input.razorpay_order_id,
      reason: input.reason ?? "Payment was not completed",
    }),
  );
});
