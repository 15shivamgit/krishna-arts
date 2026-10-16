import "dotenv/config";
import { getPrisma } from "@/lib/prisma";
import { purgeStaleGuestCarts } from "@/services/maintenance";

// Cron (daily): delete guest carts untouched for 30 days. Usage: npm run job:purge-carts
async function main(): Promise<void> {
  console.warn(`[purge-guest-carts] removed ${await purgeStaleGuestCarts()}`);
  await getPrisma().$disconnect();
}

main().catch((error: unknown) => {
  console.error("[purge-guest-carts] failed", error);
  process.exit(1);
});
