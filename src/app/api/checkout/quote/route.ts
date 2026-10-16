import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { quoteSchema } from "@/lib/validations/checkout";
import { getQuote } from "@/services/checkout";

// POST /api/checkout/quote { addressId }: totals for the cart and that address, from the database.
export const POST = userRoute(async ({ request, user }) => {
  const { addressId } = quoteSchema.parse(await readJson(request));
  return ok(await getQuote(user.id, addressId), undefined, {
    headers: { "cache-control": "no-store" },
  });
});
