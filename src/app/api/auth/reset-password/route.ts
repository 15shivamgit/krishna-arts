import { handleRoute, ok } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { getClientIp } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { assertSameOrigin } from "@/lib/security";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { resetPassword } from "@/services/auth";

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request, getEnv().NEXT_PUBLIC_SITE_URL);
  const { token, password } = resetPasswordSchema.parse(await readJson(request));
  await resetPassword(token, password, getClientIp(request));
  return ok({ reset: true });
});
