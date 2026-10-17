import { getPrisma } from "@/lib/prisma";

// Database-backed tests run against DATABASE_URL (the dev database) and must leave it unchanged:
// they either only read, re-run the idempotent seed, or write inside `rolledBack`.

export const hasDatabase = Boolean(process.env.DATABASE_URL);

class Rollback extends Error {}

/** Runs `work` in a transaction that is always rolled back, and returns its result. */
export async function rolledBack<T>(
  work: (
    tx: Parameters<Parameters<ReturnType<typeof getPrisma>["$transaction"]>[0]>[0],
  ) => Promise<T>,
): Promise<T> {
  let result: T | undefined;
  try {
    await getPrisma().$transaction(async (tx) => {
      result = await work(tx);
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
  return result as T;
}
