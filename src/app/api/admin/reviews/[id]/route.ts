import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateReviews } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { reviewStatusSchema } from "@/lib/validations/review";
import { deleteReview, setReviewStatus } from "@/services/reviews";

// PATCH approves (shows on the painting page and home) or rejects (hides) a review.
export const PATCH = adminRoute<{ id: string }>(async ({ request, params }) => {
  const { status } = reviewStatusSchema.parse(await readJson(request));
  const { slug } = await setReviewStatus(params.id, status);
  revalidateReviews([slug]);
  return ok({ id: params.id, status });
});

export const DELETE = adminRoute<{ id: string }>(async ({ params }) => {
  const { slug } = await deleteReview(params.id);
  revalidateReviews([slug]);
  return ok({ deleted: true });
});
