import "dotenv/config";
import { getPrisma } from "@/lib/prisma";
import { cancelExpiredUnpaidOrders } from "@/services/maintenance";

// Cron (every 5 minutes): cancel unpaid orders older than 30 minutes and restore stock.
// Usage: npm run job:cancel-unpaid
async function main(): Promise<void> {
  const result = await cancelExpiredUnpaidOrders();
  console.warn(`[cancel-unpaid-orders] ${JSON.stringify(result)}`);
  await getPrisma().$disconnect();
}

main().catch((error: unknown) => {
  console.error("[cancel-unpaid-orders] failed", error);
  process.exit(1);
});
