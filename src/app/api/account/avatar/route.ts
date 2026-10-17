import { z } from "zod";
import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { setProfilePhoto } from "@/services/auth";

const schema = z.strictObject({ image: z.string().trim().max(500).nullable() });

// PUT /api/account/avatar { image: url | null }: set or remove the profile photo.
export const PUT = userRoute(async ({ request, user }) => {
  const { image } = schema.parse(await readJson(request));
  await setProfilePhoto(user.id, image);
  return ok({ image });
});
