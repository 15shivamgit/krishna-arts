import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { createAddressSchema } from "@/lib/validations/address";
import { createAddress, listAddresses } from "@/services/addresses";

export const GET = userRoute(async ({ user }) => ok(await listAddresses(user.id)));

export const POST = userRoute(async ({ request, user }) => {
  const input = createAddressSchema.parse(await readJson(request));
  return ok(await createAddress(user.id, input.address, input.isDefault), undefined, {
    status: 201,
  });
});
