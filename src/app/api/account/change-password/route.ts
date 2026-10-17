import type { NextRequest } from "next/server";
import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { reissueSessionCookie } from "@/lib/session";
import { changePasswordSchema } from "@/lib/validations/auth";
import { changePassword } from "@/services/auth";

export const POST = userRoute(async ({ request, user }) => {
  const input = changePasswordSchema.parse(await readJson(request));
  const { passwordChangedAt } = await changePassword(user.id, input);
  // Other devices are signed out within the recheck interval; this one keeps working because its
  // cookie is re-issued here with the new passwordChangedAt.
  const response = ok({ changed: true });
  await reissueSessionCookie(request as NextRequest, response, {
    pca: passwordChangedAt.getTime(),
  });
  return response;
});
