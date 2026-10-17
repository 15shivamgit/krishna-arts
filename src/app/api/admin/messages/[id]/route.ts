import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateDashboard } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { messageUpdateSchema } from "@/lib/validations/content";
import { deleteMessage, setMessageRead } from "@/services/messages";

export const PATCH = adminRoute<{ id: string }>(async ({ request, params }) => {
  const { isRead } = messageUpdateSchema.parse(await readJson(request));
  await setMessageRead(params.id, isRead);
  revalidateDashboard();
  return ok({ id: params.id, isRead });
});

export const DELETE = adminRoute<{ id: string }>(async ({ params }) => {
  await deleteMessage(params.id);
  revalidateDashboard();
  return ok({ deleted: true });
});
