// ISR pages (home, product) are generated during `next build`. A secret-free CI build
// (SKIP_ENV_VALIDATION=1, docs/specs/02-architecture.md) has no database, so storefront reads fall back
// to empty content there. At runtime, and in any build that has a database configured, errors
// always propagate: a broken query must never be cached as an empty page.

export function isCiBuildWithoutDatabase(): boolean {
  return (
    process.env.NEXT_PHASE === "phase-production-build" && process.env.SKIP_ENV_VALIDATION === "1"
  );
}

export async function withBuildFallback<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (isCiBuildWithoutDatabase()) return fallback;
    throw error;
  }
}
