import { ok } from "@/lib/api-response";
import { publicRoute } from "@/lib/api-route";
import { enforceRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { newsletterSchema } from "@/lib/validations/newsletter";
import { subscribeToNewsletter } from "@/services/newsletter";

// POST /api/newsletter { email, website? } (public, same-origin, 5 per hour per IP). The answer is
// the same for new and known addresses, so the form cannot be used to check who is on the list.
export const POST = publicRoute(async ({ request }) => {
  await enforceRateLimit(getClientIp(request), RATE_LIMITS.newsletter);
  const { email, website } = newsletterSchema.parse(await readJson(request));
  if (!website) {
    const locale = request.headers.get("referer")?.includes("/hi") ? "hi" : "en";
    await subscribeToNewsletter(email, locale);
  }
  return ok({ subscribed: true }, undefined, { status: 201 });
});
