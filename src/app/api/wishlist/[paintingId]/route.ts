import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { removeFromWishlist } from "@/services/wishlist";

// DELETE /api/wishlist/[paintingId]: remove a saved painting.
export const DELETE = userRoute<{ paintingId: string }>(async ({ user, params }) => {
  await removeFromWishlist(user.id, params.paintingId);
  return ok({ paintingId: params.paintingId });
});
