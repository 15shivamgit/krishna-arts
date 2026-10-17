import { cartOk, cartRoute } from "@/lib/cart-route";
import { enforceRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { cartAddSchema } from "@/lib/validations/checkout";
import { addToCart, getCartView } from "@/services/cart";

// POST /api/cart/items { paintingId, quantity? }: adding the same painting again raises the
// quantity, never above the stock. Returns the whole cart so the drawer can show it.
export const POST = cartRoute(async ({ request, ensureOwner, searchParams }) => {
  await enforceRateLimit(getClientIp(request), RATE_LIMITS.cartAdd);
  const input = cartAddSchema.parse(await readJson(request));
  const owner = await ensureOwner();
  await addToCart(owner, input);
  return cartOk(await getCartView(owner, searchParams.get("locale") === "hi" ? "hi" : "en"), {
    status: 201,
  });
});
