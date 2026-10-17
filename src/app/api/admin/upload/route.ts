import { z } from "zod";
import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { destroyImage, isManagedPublicId } from "@/lib/cloudinary";
import { AppError } from "@/lib/errors";
import { readJson } from "@/lib/request";
import { isImageInUse } from "@/services/images";

const schema = z.strictObject({
  publicId: z.string().trim().min(1).max(255),
  url: z.string().trim().max(500).optional(),
});

// Deletes an uploaded image that nothing uses yet (the admin removed it before saving). Saved
// images are cleaned up by the save itself, so an image still in use is refused here.
export const DELETE = adminRoute(async ({ request }) => {
  const { publicId, url } = schema.parse(await readJson(request));
  if (!isManagedPublicId(publicId)) {
    throw new AppError("VALIDATION_ERROR", "That image was not uploaded by this website.");
  }
  if (await isImageInUse(url ?? publicId, publicId)) {
    throw new AppError("CONFLICT", "That image is still used on the website.");
  }
  return ok({ deleted: await destroyImage(publicId) });
});
