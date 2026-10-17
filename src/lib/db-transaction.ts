import { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";

// Under REPEATABLE READ, concurrent stock/coupon/counter updates can deadlock or hit a write
// conflict. Prisma reports that as P2034 ("transaction failed due to a write conflict or a
// deadlock"); the correct response is to run the whole transaction again.

export const TRANSACTION_CONFLICT_CODE = "P2034";

export interface RetryOptions {
  /** Total attempts including the first one. */
  maxAttempts?: number;
  baseDelayMs?: number;
  /** Injectable for tests. */
  sleep?: (ms: number) => Promise<void>;
}

const DEFAULT_MAX_ATTEMPTS = 4;
const DEFAULT_BASE_DELAY_MS = 25;

export function isTransactionConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === TRANSACTION_CONFLICT_CODE;
  }
  // Driver adapters can surface MySQL deadlock (1213) / lock wait timeout (1205) in the message.
  return error instanceof Error && /deadlock found|lock wait timeout/i.test(error.message);
}

/** Runs `operation` again when it fails with a transaction conflict. Other errors propagate. */
export async function withConflictRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= maxAttempts || !isTransactionConflict(error)) throw error;
      // Exponential backoff with jitter so competing transactions do not collide again in lockstep.
      await sleep(baseDelayMs * 2 ** (attempt - 1) * (0.5 + Math.random()));
    }
  }
}

export type TransactionClient = Prisma.TransactionClient;

/**
 * Interactive transaction with P2034 retry. Use for order creation, cancellation, payment
 * confirmation and invoice numbering. The callback must be safe to run more than once: do all
 * reads and writes through `tx`, and send emails or call external APIs after it returns.
 */
export async function runTransaction<T>(
  callback: (tx: TransactionClient) => Promise<T>,
  options: RetryOptions & { timeoutMs?: number } = {},
): Promise<T> {
  const prisma = getPrisma();
  return withConflictRetry(
    () => prisma.$transaction(callback, { timeout: options.timeoutMs ?? 15_000 }),
    options,
  );
}
