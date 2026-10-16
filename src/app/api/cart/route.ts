import { cartOk, cartRoute } from "@/lib/cart-route";
import { getCartView } from "@/services/cart";

// GET /api/cart?locale=en|hi: the cart with fresh prices and availability. Never creates a cart.
export const GET = cartRoute(async ({ owner, searchParams }) =>
  cartOk(await getCartView(owner, searchParams.get("locale") === "hi" ? "hi" : "en")),
);
