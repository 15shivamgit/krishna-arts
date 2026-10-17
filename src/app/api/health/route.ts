import { handleRoute, ok } from "@/lib/api-response";
import { getPrisma } from "@/lib/prisma";

// Liveness for the server and the database. Always 200 so the home page can tell the two apart.
export const dynamic = "force-dynamic";

export const GET = handleRoute(async () => {
  let database: "ok" | "down" = "ok";
  try {
    await getPrisma().$queryRaw`SELECT 1`;
  } catch (error) {
    database = "down";
    console.error(
      "Health check: database not reachable",
      error instanceof Error ? error.message : error,
    );
  }
  return ok({ server: "ok", database }, undefined, { headers: { "Cache-Control": "no-store" } });
});
