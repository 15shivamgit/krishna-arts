import { revalidateDashboard, revalidatePaintings } from "@/lib/cache";
import { getPrisma } from "@/lib/prisma";
import { cancelUnpaidOrder, UNPAID_ORDER_TTL_MINUTES } from "@/services/checkout";

// Scheduled jobs (12-backend-conventions.md, Scripts; run by system cron in production).

export const GUEST_CART_TTL_DAYS = 30;

/** Cancels unpaid orders older than 30 minutes and puts their paintings back on sale. */
export async function cancelExpiredUnpaidOrders(
  options: {
    now?: Date;
    ttlMinutes?: number;
    /** Tests only: limit to these orders. */ orderIds?: string[];
  } = {},
): Promise<{ found: number; cancelled: number }> {
  const now = options.now ?? new Date();
  const cutoff = new Date(
    now.getTime() - (options.ttlMinutes ?? UNPAID_ORDER_TTL_MINUTES) * 60_000,
  );
  const expired = await getPrisma().order.findMany({
    where: {
      status: "PENDING",
      paymentStatus: { in: ["PENDING", "FAILED"] },
      createdAt: { lt: cutoff },
      ...(options.orderIds ? { id: { in: options.orderIds } } : {}),
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  let cancelled = 0;
  const slugs: string[] = [];
  for (const { id } of expired) {
    // Conditional inside: an order paid meanwhile is left alone.
    const result = await cancelUnpaidOrder(id, "Payment not completed within 30 minutes", "system");
    if (result.cancelled) {
      cancelled += 1;
      slugs.push(...result.slugs);
    }
  }
  if (cancelled > 0) {
    try {
      revalidatePaintings(slugs);
      revalidateDashboard();
    } catch {
      // Outside the Next.js server (cron script) there is no cache to clear; pages refresh within 5 minutes.
    }
  }
  return { found: expired.length, cancelled };
}

/** Deletes guest carts nobody touched for 30 days (items cascade). */
export async function purgeStaleGuestCarts(
  options: { now?: Date; ttlDays?: number } = {},
): Promise<number> {
  const now = options.now ?? new Date();
  const cutoff = new Date(now.getTime() - (options.ttlDays ?? GUEST_CART_TTL_DAYS) * 86_400_000);
  const { count } = await getPrisma().cart.deleteMany({
    where: { userId: null, updatedAt: { lt: cutoff } },
  });
  return count;
}
