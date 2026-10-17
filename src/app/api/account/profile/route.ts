import type { NextRequest } from "next/server";
import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { readJson } from "@/lib/request";
import { reissueSessionCookie } from "@/lib/session";
import { profileSchema } from "@/lib/validations/auth";
import { getProfile, updateProfile } from "@/services/auth";

export const GET = userRoute(async ({ user }) => {
  const profile = await getProfile(user.id);
  if (!profile) throw new AppError("UNAUTHENTICATED", "Please log in again.");
  return ok(profile);
});

export const PATCH = userRoute(async ({ request, user }) => {
  const input = profileSchema.parse(await readJson(request));
  const updated = await updateProfile(user.id, input);
  // The header and account pages read the name from the session, so refresh it now.
  const response = ok(updated);
  await reissueSessionCookie(request as NextRequest, response, { name: updated.name });
  return response;
});
