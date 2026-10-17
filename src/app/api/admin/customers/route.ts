import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { searchParamsToObject } from "@/lib/pagination";
import { adminCustomerQuerySchema } from "@/lib/validations/orders";
import { listAdminCustomers } from "@/services/customers";

export const GET = adminRoute(async ({ searchParams }) => {
  const query = adminCustomerQuerySchema.parse(searchParamsToObject(searchParams));
  const page = await listAdminCustomers(query);
  return ok(page.items, page.meta);
});
