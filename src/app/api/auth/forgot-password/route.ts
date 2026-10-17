import { after } from "next/server";
import { handleRoute, ok } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { getClientIp } from "@/lib/rate-limit";
import { readJson } from "@/lib/request";
import { assertSameOrigin } from "@/lib/security";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { requestPasswordReset } from "@/services/auth";

// Always the same answer, whether or not the email has an account (no account probing).
export const POST = handleRoute(async (request) => {
  assertSameOrigin(request, getEnv().NEXT_PUBLIC_SITE_URL);
  const { email, locale } = forgotPasswordSchema.parse(await readJson(request));
  const pending = await requestPasswordReset(email, getClientIp(request), locale);
  // The email goes out after the response so timing does not reveal whether the account exists.
  if (pending) after(() => pending.send());
  return ok({ sent: true });
});
