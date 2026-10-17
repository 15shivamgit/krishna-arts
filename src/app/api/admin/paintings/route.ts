import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidatePaintings } from "@/lib/cache";
import { searchParamsToObject } from "@/lib/pagination";
import { readJson } from "@/lib/request";
import { adminPaintingQuerySchema, paintingInputSchema } from "@/lib/validations/painting";
import { createPainting, listAdminPaintings } from "@/services/paintings";

export const GET = adminRoute(async ({ searchParams }) => {
  const query = adminPaintingQuerySchema.parse(searchParamsToObject(searchParams));
  const page = await listAdminPaintings(query);
  return ok(page.items, page.meta);
});

export const POST = adminRoute(async ({ request, admin }) => {
  const input = paintingInputSchema.parse(await readJson(request, 50_000));
  const painting = await createPainting(input, admin.id);
  revalidatePaintings([painting.slug]);
  return ok(painting, undefined, { status: 201 });
});
