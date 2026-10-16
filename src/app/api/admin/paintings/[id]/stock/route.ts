import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidatePaintings } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { paintingStockSchema } from "@/lib/validations/painting";
import { changePaintingStock } from "@/services/paintings";

// "Mark sold" (sold offline, StockMovement SOLD_OFFLINE) or a manual stock correction.
export const POST = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const change = paintingStockSchema.parse(await readJson(request));
  const result = await changePaintingStock(params.id, change, admin.id);
  revalidatePaintings([result.slug]);
  return ok(result);
});
