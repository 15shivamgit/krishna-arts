import "dotenv/config";
import { defineConfig } from "prisma/config";

// DATABASE_URL is only needed by commands that touch the database (migrate, studio, seed).
// `prisma generate` works without it, so a build does not require a database.
const databaseUrl = process.env.DATABASE_URL ?? "mysql://user:password@localhost:3306/krishna_arts";

// `prisma migrate dev` diffs against a scratch database: "<db>_shadow" unless SHADOW_DATABASE_URL is set.
function deriveShadowUrl(url: string): string {
  const parsed = new URL(url);
  parsed.pathname = `${parsed.pathname.replace(/\/$/, "")}_shadow`;
  return parsed.toString();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    url: databaseUrl,
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL || deriveShadowUrl(databaseUrl),
  },
});
