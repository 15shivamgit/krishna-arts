import { createHash, randomBytes } from "node:crypto";
import { AppError } from "@/lib/errors";

/** 32 random bytes, URL-safe. The plain value is only ever sent to the user (email link). */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Tokens are stored hashed so a database leak does not expose usable reset links. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * CSRF defence for custom state-changing routes (docs/specs/02-architecture.md): the browser-sent Origin must match
 * this site. NextAuth's own routes use its CSRF token instead.
 */
export function assertSameOrigin(request: Request, siteUrl: string): void {
  const allowedHost = new URL(siteUrl).host;
  const origin = request.headers.get("origin");

  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new AppError("FORBIDDEN", "Request origin is not allowed.");
    }
    const requestHost = request.headers.get("host");
    if (originHost !== allowedHost && originHost !== requestHost) {
      throw new AppError("FORBIDDEN", "Request origin is not allowed.");
    }
    return;
  }

  // No Origin header: non-browser clients (curl, tests) and some same-origin GET-like requests.
  // A browser cross-origin request always sends Sec-Fetch-Site, so refuse that (a sibling
  // subdomain is "same-site", which is also not our origin).
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site" || fetchSite === "same-site") {
    throw new AppError("FORBIDDEN", "Request origin is not allowed.");
  }
}
