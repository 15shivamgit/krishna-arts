import type { TransactionClient } from "@/lib/db-transaction";

// Human-friendly numbers from named counters (DECISIONS.md, Kratavo ADR-038). The upsert is one
// INSERT ... ON DUPLICATE KEY UPDATE on MySQL, so two transactions never get the same number.
// Access never depends on these numbers being secret (Kratavo ADR-043).

export type SequenceKind = "order" | "custom" | "certificate";

const FORMAT: Record<SequenceKind, { prefix: string; digits: number }> = {
  order: { prefix: "KA", digits: 6 },
  custom: { prefix: "KAC", digits: 4 },
  certificate: { prefix: "KA-COA", digits: 6 },
};

/** Calendar year in India (IST), so numbers roll over at midnight IST on 1 January. */
export function istYear(date: Date = new Date()): number {
  return new Date(date.getTime() + 5.5 * 60 * 60 * 1000).getUTCFullYear();
}

export function sequenceName(kind: SequenceKind, year: number): string {
  return `${kind}-${year}`;
}

/** KA-2026-000001, KAC-2026-0001, KA-COA-2026-000001 */
export function formatSequence(kind: SequenceKind, year: number, value: number): string {
  const { prefix, digits } = FORMAT[kind];
  return `${prefix}-${year}-${String(value).padStart(digits, "0")}`;
}

/** Takes the next number inside the caller's transaction. */
export async function nextSequence(
  tx: TransactionClient,
  kind: SequenceKind,
  date: Date = new Date(),
): Promise<string> {
  const year = istYear(date);
  const name = sequenceName(kind, year);
  const counter = await tx.sequenceCounter.upsert({
    where: { name },
    create: { name, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
    select: { lastNumber: true },
  });
  return formatSequence(kind, year, counter.lastNumber);
}
