import { ok } from "@/lib/api-response";
import { publicRoute } from "@/lib/api-route";
import { getCurrentUser } from "@/lib/session";
import { getViewer } from "@/services/wishlist";

// GET /api/viewer: one small request after each page load paints the header (photo or initial and
// first name) and the wishlist hearts, so the pages themselves stay static. A guest gets 200 with
// `user: null` (no 401 noise in the console).
export const GET = publicRoute(async () => {
  const user = await getCurrentUser();
  return ok(await getViewer(user?.id ?? null), undefined, {
    headers: { "cache-control": "private, no-store" },
  });
});
