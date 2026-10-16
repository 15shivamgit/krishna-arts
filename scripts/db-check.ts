import "dotenv/config";
import { getPrisma } from "@/lib/prisma";

// Smoke test for the Prisma 7 + MariaDB adapter + MySQL connection: version, charset, collation,
// and that the app user can do a round trip. Usage: npm run db:check
async function main(): Promise<void> {
  const prisma = getPrisma();
  const [info] = await prisma.$queryRaw<
    { version: string; db: string; charset: string; collation: string; user: string }[]
  >`SELECT VERSION() AS version, DATABASE() AS db,
      @@character_set_database AS charset, @@collation_database AS collation,
      CURRENT_USER() AS user`;
  console.warn("Connected:", info);
  await prisma.$disconnect();
}

main().catch((error: unknown) => {
  console.error("Database check failed:", error);
  process.exit(1);
});
