import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { resetMemoryRateLimits } from "@/lib/rate-limit";
import { hashToken } from "@/lib/security";
import { createAddress, deleteAddress, listAddresses, updateAddress } from "@/services/addresses";
import {
  authenticateCredentials,
  changePassword,
  isResetTokenValid,
  registerUser,
  requestPasswordReset,
  resetPassword,
} from "@/services/auth";
import { hasDatabase } from "../helpers/db";

// Writes real rows under the "zz-test-" email prefix and removes them afterwards.
const PREFIX = "zz-test-";
const IP = "203.0.113.7";
const email = (name: string) =>
  `${PREFIX}${name}-${Math.random().toString(36).slice(2, 8)}@example.com`;
const PASSWORD = "Gold-foil-2026";

// Emails are printed by the console transport in tests; keep the output quiet.
vi.spyOn(console, "warn").mockImplementation(() => undefined);

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : "OTHER";
  }
}

async function fieldsOf(promise: Promise<unknown>): Promise<Record<string, string> | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.fields : undefined;
  }
}

const address = {
  fullName: "Asha Devi",
  phone: "+919876500001",
  line1: "12 Boring Road",
  line2: null,
  city: "Patna",
  state: "Bihar",
  pincode: "800001",
  country: "IN",
};

describe.skipIf(!hasDatabase)("auth service", () => {
  beforeEach(() => resetMemoryRateLimits());
  afterAll(async () => {
    await getPrisma().user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  });

  it("registers a customer, rejects a duplicate email and a weak password", async () => {
    const mail = email("reg");
    const user = await registerUser(
      { name: "Asha", email: mail, phone: "+919876500001", password: PASSWORD },
      IP,
    );
    expect(user.role).toBe("CUSTOMER");
    const stored = await getPrisma().user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.passwordHash).not.toContain(PASSWORD);

    expect(
      await fieldsOf(
        registerUser({ name: "Asha", email: mail, phone: "+919876500001", password: PASSWORD }, IP),
      ),
    ).toEqual({ email: "validation.emailTaken" });
    expect(
      await fieldsOf(
        registerUser(
          { name: "Asha", email: email("weak"), phone: "+919876500001", password: "password123" },
          IP,
        ),
      ),
    ).toEqual({ password: "validation.passwordWeak" });
  });

  it("logs in with the right password only, and never a deactivated account", async () => {
    const mail = email("login");
    const user = await registerUser(
      { name: "Rohan", email: mail, phone: "+919876500002", password: PASSWORD },
      IP,
    );
    expect(await authenticateCredentials(mail, PASSWORD, IP)).toMatchObject({ id: user.id });
    expect(await authenticateCredentials(mail, "Wrong-password-1", IP)).toBeNull();
    expect(await authenticateCredentials(email("nobody"), PASSWORD, IP)).toBeNull();
    await getPrisma().user.update({ where: { id: user.id }, data: { isActive: false } });
    expect(await authenticateCredentials(mail, PASSWORD, IP)).toBeNull();
  });

  it("rate limits repeated login attempts", async () => {
    const mail = email("limit");
    let code: string | undefined;
    for (let attempt = 0; attempt < 12 && !code; attempt += 1) {
      code = await codeOf(authenticateCredentials(mail, "Wrong-password-1", "198.51.100.9"));
    }
    expect(code).toBe("RATE_LIMITED");
  });

  it("resets a password with a single-use token and rejects expired ones", async () => {
    const mail = email("reset");
    await registerUser(
      { name: "Anita", email: mail, phone: "+447700900123", password: PASSWORD },
      IP,
    );
    const pending = await requestPasswordReset(mail, IP, "hi");
    expect(pending).not.toBeNull();
    expect(await requestPasswordReset(email("unknown"), IP)).toBeNull();

    // The emailed token is only known to the user; read the newest hash and create a known token.
    const prisma = getPrisma();
    const row = await prisma.passwordResetToken.findFirstOrThrow({
      where: { user: { email: mail }, usedAt: null },
      orderBy: { createdAt: "desc" },
    });
    const token = "known-token-for-test-0123456789";
    await prisma.passwordResetToken.update({
      where: { id: row.id },
      data: { tokenHash: hashToken(token) },
    });

    expect(await isResetTokenValid(token)).toBe(true);
    await resetPassword(token, "New-gold-foil-77", IP);
    expect(await authenticateCredentials(mail, "New-gold-foil-77", IP)).not.toBeNull();
    expect(await authenticateCredentials(mail, PASSWORD, IP)).toBeNull();
    // Second use fails.
    expect(await fieldsOf(resetPassword(token, "Another-pass-88", IP))).toEqual({
      token: "validation.resetLinkInvalid",
    });

    // An expired token fails.
    await requestPasswordReset(mail, IP);
    const fresh = await prisma.passwordResetToken.findFirstOrThrow({
      where: { user: { email: mail }, usedAt: null },
    });
    const expired = "expired-token-for-test-0123456789";
    await prisma.passwordResetToken.update({
      where: { id: fresh.id },
      data: { tokenHash: hashToken(expired), expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await isResetTokenValid(expired)).toBe(false);
    expect(await codeOf(resetPassword(expired, "Another-pass-88", IP))).toBe("BAD_REQUEST");
  });

  it("changes a password only with the correct current one and stamps passwordChangedAt", async () => {
    const mail = email("change");
    const user = await registerUser(
      { name: "Meera", email: mail, phone: "+919876500003", password: PASSWORD },
      IP,
    );
    expect(
      await fieldsOf(
        changePassword(user.id, { currentPassword: "Nope-12345", newPassword: "Fresh-pass-99" }),
      ),
    ).toEqual({
      currentPassword: "validation.currentPasswordWrong",
    });
    expect(
      await fieldsOf(changePassword(user.id, { currentPassword: PASSWORD, newPassword: PASSWORD })),
    ).toEqual({
      newPassword: "validation.passwordSame",
    });
    const { passwordChangedAt } = await changePassword(user.id, {
      currentPassword: PASSWORD,
      newPassword: "Fresh-pass-99",
    });
    expect(passwordChangedAt).toBeInstanceOf(Date);
    expect(await authenticateCredentials(mail, "Fresh-pass-99", IP)).not.toBeNull();
  });
});

describe.skipIf(!hasDatabase)("addresses", () => {
  afterAll(async () => {
    await getPrisma().user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  });

  it("keeps exactly one default and never touches another customer's address", async () => {
    resetMemoryRateLimits();
    const owner = await registerUser(
      { name: "Owner", email: email("addr"), phone: "+919876500004", password: PASSWORD },
      IP,
    );
    const other = await registerUser(
      { name: "Other", email: email("addr2"), phone: "+919876500005", password: PASSWORD },
      IP,
    );

    const first = await createAddress(owner.id, address);
    expect(first.isDefault).toBe(true); // the first address is always the default
    const second = await createAddress(owner.id, { ...address, city: "Gaya" }, true);
    let list = await listAddresses(owner.id);
    expect(list.filter((a) => a.isDefault).map((a) => a.id)).toEqual([second.id]);

    // Another customer cannot change or delete it.
    expect(await codeOf(updateAddress(other.id, second.id, { isDefault: true }))).toBe("NOT_FOUND");
    await deleteAddress(other.id, second.id);
    expect((await listAddresses(owner.id)).length).toBe(2);

    // Deleting the default promotes another one.
    await deleteAddress(owner.id, second.id);
    list = await listAddresses(owner.id);
    expect(list).toHaveLength(1);
    expect(list[0]?.isDefault).toBe(true);
  });
});
