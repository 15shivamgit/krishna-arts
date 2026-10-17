import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { deleteSubscriber } from "@/services/newsletter";

// DELETE /api/admin/subscribers/[id]: removes the address (e.g. the person asked to be removed).
export const DELETE = adminRoute<{ id: string }>(async ({ params }) => {
  await deleteSubscriber(params.id);
  return ok({ deleted: true });
});
