// Runs once when the server starts, so a missing or malformed variable fails loudly at boot
// instead of on the first request. Set SKIP_ENV_VALIDATION=1 for builds without secrets (CI).
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.SKIP_ENV_VALIDATION === "1") return;
  const { getEnv } = await import("@/lib/env");
  const env = getEnv();

  // Without Redis the rate limits live in this process only: fine for one server, but each
  // restart or extra instance resets them (docs/specs/02-architecture.md).
  if (
    process.env.NODE_ENV === "production" &&
    !(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN)
  ) {
    console.warn(
      "[security] UPSTASH_REDIS_REST_URL/TOKEN are not set: rate limits are per process only.",
    );
  }
}

// Errors thrown while rendering pages and route handlers. The digest is the same value the error
// page shows as "Reference", so a customer report can be matched to this log line.
export function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routeType: string; routePath: string },
): void {
  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest?: unknown }).digest)
      : "none";
  const message = error instanceof Error ? error.message : "unknown error";
  console.error(
    `[request-error] digest=${digest} ${request.method} ${request.path} (${context.routeType} ${context.routePath}): ${message}`,
  );
}
