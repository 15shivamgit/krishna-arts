import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { readJson } from "@/lib/request";
import { customerUpdateSchema } from "@/lib/validations/orders";
import { getAdminCustomer, updateCustomer } from "@/services/customers";

export const GET = adminRoute<{ id: string }>(async ({ params }) =>
  ok(await getAdminCustomer(params.id)),
);

// { isActive } to deactivate / reactivate, { role } to make or remove an admin.
export const PATCH = adminRoute<{ id: string }>(async ({ request, params, admin }) => {
  const change = customerUpdateSchema.parse(await readJson(request));
  return ok(await updateCustomer(params.id, change, admin.id));
});
