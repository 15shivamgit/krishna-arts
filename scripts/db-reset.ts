import "dotenv/config";
import { spawnSync } from "node:child_process";

// Development only: drops the database, re-applies all migrations and re-seeds.
// Usage: npm run db:reset
if (process.env.NODE_ENV === "production") {
  console.error("db:reset is disabled when NODE_ENV=production.");
  process.exit(1);
}

const result = spawnSync("npx", ["prisma", "migrate", "reset", "--force"], {
  stdio: "inherit",
  shell: true,
});
process.exit(result.status ?? 1);
