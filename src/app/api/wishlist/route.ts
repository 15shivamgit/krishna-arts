import { z } from "zod";
import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { addToWishlist } from "@/services/wishlist";

const schema = z.strictObject({ paintingId: z.string().trim().min(1).max(40) });

// POST /api/wishlist { paintingId }: save a painting (signed-in customers; saving twice is fine).
export const POST = userRoute(async ({ request, user }) => {
  const { paintingId } = schema.parse(await readJson(request));
  await addToWishlist(user.id, paintingId);
  return ok({ paintingId }, undefined, { status: 201 });
});
