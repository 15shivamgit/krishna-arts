import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { respondSchema } from "@/lib/validations/custom";
import { respondToQuote } from "@/services/custom-requests";

// POST /api/custom-requests/[requestNumber]/respond { accept: true, addressId } or
// { accept: false, reason? }. Accepting saves the delivery address; the request becomes ACCEPTED
// when the advance is paid (at once when the quote needs no advance).
export const POST = userRoute<{ requestNumber: string }>(async ({ request, params, user }) => {
  const input = respondSchema.parse(await readJson(request));
  return ok(await respondToQuote(user.id, params.requestNumber, input));
});
