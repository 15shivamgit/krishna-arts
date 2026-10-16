import { handleRoute, ok } from "@/lib/api-response";
import { processRazorpayWebhook } from "@/services/payments";

// POST /api/webhooks/razorpay: public, authenticated only by the signature over the raw body. No
// same-origin check (Razorpay is not a browser) and no session. 200 once an event is stored and
// handled so Razorpay stops retrying; a failure replies 500 so it tries again.
export const POST = handleRoute(async (request) => {
  const rawBody = await request.text();
  if (rawBody.length > 200_000) {
    return Response.json(
      { success: false, error: { code: "BAD_REQUEST", message: "Payload too large." } },
      { status: 413 },
    );
  }
  const result = await processRazorpayWebhook({
    rawBody,
    signature: request.headers.get("x-razorpay-signature"),
    eventId: request.headers.get("x-razorpay-event-id"),
  });
  return ok({ status: result.status });
});
