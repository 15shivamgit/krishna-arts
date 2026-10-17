import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { getCustomerRequest } from "@/services/custom-requests";

// GET /api/custom-requests/[requestNumber]: one of the customer's own requests; anyone else's is a 404.
export const GET = userRoute<{ requestNumber: string }>(async ({ user, params }) => {
  const request = await getCustomerRequest(user.id, params.requestNumber);
  if (!request) throw new AppError("NOT_FOUND", "Custom request not found.");
  return ok(request, undefined, { headers: { "cache-control": "private, no-store" } });
});
