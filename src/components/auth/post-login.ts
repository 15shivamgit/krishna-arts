"use client";

import { getSession } from "next-auth/react";
import { safeRedirectPath } from "@/lib/redirect";

/** Where to go right after signing in: the requested page, else /admin for admins or the account. */
export async function resolvePostLoginPath(
  callbackUrl: string | null,
  locale: string,
): Promise<string> {
  if (callbackUrl) return safeRedirectPath(callbackUrl);
  const session = await getSession();
  if (session?.user?.role === "ADMIN") return "/admin";
  return locale === "hi" ? "/hi/account" : "/account";
}
