import { cartOk, cartRoute } from "@/lib/cart-route";
import { AppError } from "@/lib/errors";
import { readJson } from "@/lib/request";
import { cartUpdateSchema } from "@/lib/validations/checkout";
import { getCartView, removeCartItem, updateCartItem } from "@/services/cart";

function locale(searchParams: URLSearchParams) {
  return searchParams.get("locale") === "hi" ? "hi" : "en";
}

// PATCH { quantity } / DELETE one cart line; both only for the visitor's own cart.
export const PATCH = cartRoute<{ id: string }>(async ({ request, owner, params, searchParams }) => {
  if (!owner) throw new AppError("NOT_FOUND", "This item is not in your cart.");
  const { quantity } = cartUpdateSchema.parse(await readJson(request));
  await updateCartItem(owner, params.id, quantity);
  return cartOk(await getCartView(owner, locale(searchParams)));
});

export const DELETE = cartRoute<{ id: string }>(async ({ owner, params, searchParams }) => {
  if (!owner) throw new AppError("NOT_FOUND", "This item is not in your cart.");
  await removeCartItem(owner, params.id);
  return cartOk(await getCartView(owner, locale(searchParams)));
});
