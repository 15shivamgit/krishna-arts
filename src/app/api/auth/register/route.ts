import { handleRoute, ok } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { getClientIp } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { assertSameOrigin } from "@/lib/security";
import { registerSchema } from "@/lib/validations/auth";
import { registerUser } from "@/services/auth";

// POST /api/auth/register?locale=hi  (the locale only picks the link language in the welcome email)
export const POST = handleRoute(async (request) => {
  assertSameOrigin(request, getEnv().NEXT_PUBLIC_SITE_URL);
  const input = registerSchema.parse(await readJson(request));
  const locale = new URL(request.url).searchParams.get("locale") === "hi" ? "hi" : "en";
  const user = await registerUser(input, getClientIp(request), locale);
  return ok({ id: user.id, email: user.email, name: user.name }, undefined, { status: 201 });
});
