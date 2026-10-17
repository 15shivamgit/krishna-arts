import type { Address } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import type { AddressInput } from "@/lib/validations/address";

// Saved addresses: at most 10 per user, exactly one default, every query scoped to the signed-in
// user's id so nobody can read or change another customer's address (Kratavo services/addresses.ts).

export const MAX_ADDRESSES = 10;

export interface SavedAddress {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
}

function toSaved(row: Address): SavedAddress {
  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    country: row.country,
    isDefault: row.isDefault,
  };
}

export async function listAddresses(userId: string): Promise<SavedAddress[]> {
  const rows = await getPrisma().address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take: MAX_ADDRESSES,
  });
  return rows.map(toSaved);
}

export async function createAddress(
  userId: string,
  input: AddressInput,
  isDefault = false,
): Promise<SavedAddress> {
  return getPrisma().$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES) {
      throw new AppError("CONFLICT", `You can save up to ${MAX_ADDRESSES} addresses.`, {
        fields: { _: "validation.addressLimit" },
      });
    }
    const makeDefault = count === 0 || isDefault; // the first address is always the default
    if (makeDefault)
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    const row = await tx.address.create({ data: { ...input, userId, isDefault: makeDefault } });
    return toSaved(row);
  });
}

export async function updateAddress(
  userId: string,
  id: string,
  input: { address?: AddressInput; isDefault?: boolean },
): Promise<SavedAddress> {
  return getPrisma().$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, userId }, select: { id: true } });
    if (!existing) throw new AppError("NOT_FOUND", "Address not found.");
    if (input.isDefault === true) {
      await tx.address.updateMany({
        where: { userId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }
    const row = await tx.address.update({
      where: { id },
      data: {
        ...(input.address ?? {}),
        // Turning the default off happens by choosing another one, so there is always exactly one.
        ...(input.isDefault === true ? { isDefault: true } : {}),
      },
    });
    return toSaved(row);
  });
}

export async function deleteAddress(userId: string, id: string): Promise<void> {
  await getPrisma().$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, userId } });
    if (!existing) return; // already gone: deleting twice is harmless
    await tx.address.delete({ where: { id } });
    if (existing.isDefault) {
      const next = await tx.address.findFirst({
        where: { userId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true },
      });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
