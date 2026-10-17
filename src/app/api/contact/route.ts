import { ok } from "@/lib/api-response";
import { publicRoute } from "@/lib/api-route";
import { enforceRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { contactSchema } from "@/lib/validations/contact";
import { submitContactMessage } from "@/services/contact";

// POST /api/contact (public, same-origin, 5 messages per hour per IP).
export const POST = publicRoute(async ({ request }) => {
  await enforceRateLimit(getClientIp(request), RATE_LIMITS.contact);
  const input = contactSchema.parse(await readJson(request));
  await submitContactMessage(input);
  return ok({ received: true }, undefined, { status: 201 });
});
