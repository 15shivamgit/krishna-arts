import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { quoteSchema } from "@/lib/validations/checkout";
import { getQuote } from "@/services/checkout";

// POST /api/checkout/quote { addressId, couponCode? }: totals for the cart, that address and the
// coupon, from the database. A coupon that cannot be used comes back as `couponProblem`.
export const POST = userRoute(async ({ request, user }) => {
  const { addressId, couponCode } = quoteSchema.parse(await readJson(request));
  return ok(await getQuote(user.id, addressId, couponCode), undefined, {
    headers: { "cache-control": "no-store" },
  });
});
