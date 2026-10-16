import { z } from "zod";
import { isCountryCode } from "@/lib/countries";
import { getStateByName } from "@/lib/india-states";
import { nameSchema, phoneSchema } from "@/lib/validations/common";

// Addresses in India use the state list and a 6-digit pincode; other countries take any state or
// region and a postal code. The shipping zone is derived from country + state (01-requirements.md).

// Accepts "", null or a missing value as "not given": the browser sends the parsed form values
// (where an empty field is already null), and the server parses them again.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "validation.tooLong")
    .nullish()
    .transform((value) => (value ? value : null));

export const addressSchema = z
  .object({
    fullName: nameSchema,
    phone: phoneSchema,
    line1: z.string().trim().min(5, "validation.line1Min").max(200, "validation.tooLong"),
    line2: optionalText(200),
    city: z.string().trim().min(2, "validation.cityRequired").max(100, "validation.tooLong"),
    state: z.string().trim().min(2, "validation.stateRequired").max(100, "validation.tooLong"),
    pincode: z.string().trim().min(3, "validation.postalCode").max(15, "validation.postalCode"),
    country: z.string().trim().toUpperCase().refine(isCountryCode, "validation.countryInvalid"),
  })
  .superRefine((address, ctx) => {
    if (address.country !== "IN") return;
    if (!getStateByName(address.state)) {
      ctx.addIssue({ code: "custom", path: ["state"], message: "validation.stateRequired" });
    }
    if (!/^[1-9]\d{5}$/.test(address.pincode)) {
      ctx.addIssue({ code: "custom", path: ["pincode"], message: "validation.pincodeIndia" });
    }
  })
  .transform((address) => {
    // Store the canonical state name for India, so "orissa" and "Odisha" are the same zone.
    if (address.country !== "IN") return address;
    return { ...address, state: getStateByName(address.state)?.name ?? address.state };
  });

export const createAddressSchema = z.strictObject({
  address: addressSchema,
  isDefault: z.boolean().optional().default(false),
});

export const updateAddressSchema = z
  .strictObject({ address: addressSchema.optional(), isDefault: z.boolean().optional() })
  .refine(
    (value) => value.address !== undefined || value.isDefault !== undefined,
    "validation.required",
  );

export type AddressInput = z.output<typeof addressSchema>;
export type AddressFormValues = z.input<typeof addressSchema>;
