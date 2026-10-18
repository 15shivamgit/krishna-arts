import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { searchParamsToObject } from "@/lib/pagination";
import { reviewQuerySchema } from "@/lib/validations/review";
import { listAdminReviews } from "@/services/reviews";

// GET /api/admin/reviews?status=PENDING|APPROVED|REJECTED&cursor=&limit=
export const GET = adminRoute(async ({ searchParams }) => {
  const page = await listAdminReviews(reviewQuerySchema.parse(searchParamsToObject(searchParams)));
  return ok(page.items, page.meta);
});
