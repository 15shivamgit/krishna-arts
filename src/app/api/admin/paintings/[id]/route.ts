import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidatePaintings } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { paintingInputSchema, paintingToggleSchema } from "@/lib/validations/painting";
import {
  deletePainting,
  getAdminPainting,
  togglePainting,
  updatePainting,
} from "@/services/paintings";

export const GET = adminRoute<{ id: string }>(async ({ params }) =>
  ok(await getAdminPainting(params.id)),
);

// Full form save, or a quick toggle from the list ({ isPublished } / { isFeatured }).
export const PATCH = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const body = await readJson(request, 50_000);
  const toggle = paintingToggleSchema.safeParse(body);
  if (toggle.success) {
    const painting = await togglePainting(params.id, toggle.data);
    revalidatePaintings([painting.slug]);
    return ok(painting);
  }
  const input = paintingInputSchema.parse(body);
  const painting = await updatePainting(params.id, input, admin.id);
  revalidatePaintings([painting.slug, painting.previousSlug]);
  return ok(await getAdminPainting(painting.id));
});

export const DELETE = adminRoute<{ id: string }>(async ({ params }) => {
  const painting = await deletePainting(params.id);
  revalidatePaintings([painting.slug]);
  return ok({ deleted: true });
});
