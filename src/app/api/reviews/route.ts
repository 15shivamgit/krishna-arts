import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { reviewInputSchema } from "@/lib/validations/review";
import { submitReview } from "@/services/reviews";

// POST /api/reviews: write or edit a review of a painting from the customer's own delivered order
// (10 per hour). It waits for the owners' approval before it shows; the owners get an email.
export const POST = userRoute(async ({ request, user }) => {
  await enforceRateLimit(user.id, RATE_LIMITS.review);
  const input = reviewInputSchema.parse(await readJson(request));
  return ok(await submitReview(user.id, input), undefined, { status: 201 });
});
