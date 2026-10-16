import { z } from "zod";
import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateSettings } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { readAllSettings, updateSettings } from "@/services/settings";

// Only the keys sent are changed; each is validated against its own schema (settings-schema.ts).
const updateSchema = z.strictObject({ values: z.record(z.string(), z.unknown()) });

export const GET = adminRoute(async () => ok(await readAllSettings()));

export const PUT = adminRoute(async ({ request }) => {
  const { values } = updateSchema.parse(await readJson(request, 100_000));
  const settings = await updateSettings(values);
  revalidateSettings();
  return ok(settings);
});
