import { ok } from "@/lib/api-response";
import { userRoute } from "@/lib/api-route";
import { readJson } from "@/lib/request";
import { updateAddressSchema } from "@/lib/validations/address";
import { deleteAddress, updateAddress } from "@/services/addresses";

export const PATCH = userRoute<{ id: string }>(async ({ request, user, params }) => {
  const input = updateAddressSchema.parse(await readJson(request));
  return ok(await updateAddress(user.id, params.id, input));
});

export const DELETE = userRoute<{ id: string }>(async ({ user, params }) => {
  await deleteAddress(user.id, params.id);
  return ok({ id: params.id });
});
