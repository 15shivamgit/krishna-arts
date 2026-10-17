import type { TransactionClient } from "@/lib/db-transaction";

// Stock moves tied to orders (02-architecture.md, Payment safety rules). Every change writes a
// StockMovement, so stock always equals the sum of movements.

/**
 * Takes the paintings for an order: a conditional decrement per line, so two buyers can never
 * both get the last piece. Returns the ids of paintings that were not available.
 */
export async function takeStock(
  tx: TransactionClient,
  input: {
    orderId: string;
    orderNumber: string;
    lines: { paintingId: string; quantity: number }[];
  },
): Promise<string[]> {
  const missing: string[] = [];
  for (const line of input.lines) {
    const updated = await tx.painting.updateMany({
      where: {
        id: line.paintingId,
        stock: { gte: line.quantity },
        deletedAt: null,
        isPublished: true,
      },
      data: { stock: { decrement: line.quantity } },
    });
    if (updated.count === 0) {
      missing.push(line.paintingId);
      continue;
    }
    await tx.stockMovement.create({
      data: {
        paintingId: line.paintingId,
        change: -line.quantity,
        reason: "SALE",
        orderId: input.orderId,
        note: `Order ${input.orderNumber}`,
      },
    });
  }
  return missing;
}

/**
 * Puts an order's paintings back on sale (cancellation). The caller must have just moved the
 * order to CANCELLED with a conditional update, which is what makes this run once per order.
 */
export async function restoreStock(
  tx: TransactionClient,
  input: { orderId: string; orderNumber: string; adminId?: string | null },
): Promise<string[]> {
  const items = await tx.orderItem.findMany({
    where: { orderId: input.orderId },
    select: { paintingId: true, quantity: true, slugSnapshot: true },
  });
  for (const item of items) {
    await tx.painting.update({
      where: { id: item.paintingId },
      data: { stock: { increment: item.quantity } },
    });
    await tx.stockMovement.create({
      data: {
        paintingId: item.paintingId,
        change: item.quantity,
        reason: "CANCEL_RESTORE",
        orderId: input.orderId,
        note: `Order ${input.orderNumber} cancelled`,
        adminId: input.adminId ?? null,
      },
    });
  }
  return items.map((item) => item.slugSnapshot);
}
