import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { cursorQuerySchema, searchParamsToObject } from "@/lib/pagination";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { customRequestSchema } from "@/lib/validations/custom";
import { createCustomRequest, listCustomerRequests } from "@/services/custom-requests";

// GET /api/custom-requests?cursor=&limit=: the signed-in customer's own requests, newest first.
export const GET = userRoute(async ({ user, searchParams }) => {
  const page = await listCustomerRequests(
    user.id,
    cursorQuerySchema.parse(searchParamsToObject(searchParams)),
  );
  return ok(page.items, page.meta, { headers: { "cache-control": "private, no-store" } });
});

// POST /api/custom-requests: a new custom painting request (5 per hour per customer). Contact
// details come from the account; the admins get an email.
export const POST = userRoute(async ({ request, user }) => {
  await enforceRateLimit(user.id, RATE_LIMITS.customRequest);
  const input = customRequestSchema.parse(await readJson(request));
  return ok(await createCustomRequest(user.id, input), undefined, { status: 201 });
});
