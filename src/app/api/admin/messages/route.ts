import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { searchParamsToObject } from "@/lib/pagination";
import { messageQuerySchema } from "@/lib/validations/content";
import { listMessages } from "@/services/messages";

export const GET = adminRoute(async ({ searchParams }) => {
  const page = await listMessages(messageQuerySchema.parse(searchParamsToObject(searchParams)));
  return ok(page.items, page.meta);
});
