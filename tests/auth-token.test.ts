import { describe, expect, it, vi } from "vitest";
import {
  ADMIN_SESSION_MAX_MS,
  claimsForNewSession,
  refreshClaims,
  type CurrentUserRow,
} from "@/lib/auth-token";
import { evaluateAccess } from "@/lib/route-access";
import { PASSWORD_RECHECK_INTERVAL_MS } from "@/lib/session-validity";

const NOW = 1_800_000_000_000;

function row(overrides: Partial<CurrentUserRow> = {}): CurrentUserRow {
  return { name: "Asha", role: "CUSTOMER", isActive: true, passwordChangedAt: null, ...overrides };
}

const customer = claimsForNewSession(
  { id: "u1", role: "CUSTOMER", name: "Asha", passwordChangedAt: null },
  NOW,
);
const admin = claimsForNewSession(
  { id: "a1", role: "ADMIN", name: "Admin", passwordChangedAt: null },
  NOW,
);

describe("refreshClaims", () => {
  it("does no database work before the recheck interval", async () => {
    const load = vi.fn(async () => row());
    const result = await refreshClaims(customer, load, NOW + 60_000);
    expect(load).not.toHaveBeenCalled();
    expect(result).toEqual(customer);
  });

  it("rechecks once the interval has elapsed and refreshes role and name", async () => {
    const load = vi.fn(async () => row({ role: "ADMIN", name: "Asha V" }));
    const later = NOW + PASSWORD_RECHECK_INTERVAL_MS;
    const result = await refreshClaims(customer, load, later);
    expect(load).toHaveBeenCalledTimes(1);
    expect(result.role).toBe("ADMIN");
    expect(result.name).toBe("Asha V");
    expect(result.chk).toBe(later);
    expect(result.invalid).toBeUndefined();
  });

  it("ends sessions issued before a password change", async () => {
    const load = async () => row({ passwordChangedAt: new Date(NOW + 1_000) });
    const result = await refreshClaims(customer, load, NOW + PASSWORD_RECHECK_INTERVAL_MS);
    expect(result.invalid).toBe(true);
  });

  it("keeps sessions issued after the latest password change", async () => {
    const changed = new Date(NOW - 5_000);
    const fresh = claimsForNewSession(
      { id: "u1", role: "CUSTOMER", name: "Asha", passwordChangedAt: changed },
      NOW,
    );
    const result = await refreshClaims(
      fresh,
      async () => row({ passwordChangedAt: changed }),
      NOW + PASSWORD_RECHECK_INTERVAL_MS,
    );
    expect(result.invalid).toBeUndefined();
  });

  it("ends sessions for deleted or deactivated users", async () => {
    const later = NOW + PASSWORD_RECHECK_INTERVAL_MS;
    expect((await refreshClaims(customer, async () => null, later)).invalid).toBe(true);
    expect(
      (await refreshClaims(customer, async () => row({ isActive: false }), later)).invalid,
    ).toBe(true);
  });

  it("expires admin sessions 12 hours after login even without a recheck", async () => {
    const load = vi.fn(async () => row({ role: "ADMIN" }));
    const result = await refreshClaims(admin, load, NOW + ADMIN_SESSION_MAX_MS + 1);
    expect(result.invalid).toBe(true);
    expect(load).not.toHaveBeenCalled();
    // Customers are not subject to the 12 hour limit.
    const kept = await refreshClaims(customer, async () => row(), NOW + ADMIN_SESSION_MAX_MS + 1);
    expect(kept.invalid).toBeUndefined();
  });
});

describe("evaluateAccess (middleware rules)", () => {
  const customerToken = { ...customer };
  const adminToken = { ...admin };

  it("sends anonymous visitors to login with a safe callback", () => {
    expect(evaluateAccess("/account/password", "", null, NOW)).toEqual({
      type: "redirect",
      to: "/login?callbackUrl=%2Faccount%2Fpassword",
    });
    expect(evaluateAccess("/admin", "?tab=1", null, NOW)).toMatchObject({ type: "redirect" });
    // Checkout needs an account (a guest cart merges in at login).
    expect(evaluateAccess("/hi/checkout", "", null, NOW)).toEqual({
      type: "redirect",
      to: "/hi/login?callbackUrl=%2Fhi%2Fcheckout",
    });
    expect(evaluateAccess("/checkout", "", customerToken, NOW)).toEqual({ type: "allow" });
  });

  it("returns JSON 401 for anonymous API calls", () => {
    expect(evaluateAccess("/api/account/profile", "", null, NOW)).toMatchObject({
      type: "json",
      status: 401,
    });
    expect(evaluateAccess("/api/admin/paintings", "", null, NOW)).toMatchObject({
      type: "json",
      status: 401,
    });
  });

  it("blocks a customer from admin pages and admin APIs", () => {
    expect(evaluateAccess("/admin", "", customerToken, NOW)).toEqual({
      type: "redirect",
      to: "/account?denied=admin",
    });
    expect(evaluateAccess("/admin/orders", "", customerToken, NOW)).toMatchObject({
      type: "redirect",
    });
    expect(evaluateAccess("/api/admin/orders", "", customerToken, NOW)).toMatchObject({
      type: "json",
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("lets customers use account pages and admins use everything", () => {
    expect(evaluateAccess("/account", "", customerToken, NOW)).toEqual({ type: "allow" });
    expect(evaluateAccess("/api/account/profile", "", customerToken, NOW)).toEqual({
      type: "allow",
    });
    expect(evaluateAccess("/admin", "", adminToken, NOW)).toEqual({ type: "allow" });
    expect(evaluateAccess("/api/admin/orders", "", adminToken, NOW)).toEqual({ type: "allow" });
  });

  it("treats invalid and expired-admin tokens as signed out", () => {
    expect(evaluateAccess("/account", "", { ...customer, invalid: true }, NOW)).toMatchObject({
      type: "redirect",
    });
    expect(evaluateAccess("/admin", "", adminToken, NOW + ADMIN_SESSION_MAX_MS + 1)).toMatchObject({
      type: "redirect",
      to: expect.stringContaining("/login"),
    });
  });

  it("skips the login page for signed-in users and leaves public pages alone", () => {
    expect(evaluateAccess("/login", "", customerToken, NOW)).toEqual({
      type: "redirect",
      to: "/account",
    });
    expect(evaluateAccess("/login", "", adminToken, NOW)).toEqual({
      type: "redirect",
      to: "/admin",
    });
    expect(evaluateAccess("/shop", "", null, NOW)).toEqual({ type: "allow" });
    expect(evaluateAccess("/reset-password", "?token=x", null, NOW)).toEqual({ type: "allow" });
  });

  it("keeps the Hindi prefix on login redirects and the account page", () => {
    expect(evaluateAccess("/hi/account/addresses", "", null, NOW)).toEqual({
      type: "redirect",
      to: "/hi/login?callbackUrl=%2Fhi%2Faccount%2Faddresses",
    });
    expect(evaluateAccess("/hi/login", "", customerToken, NOW)).toEqual({
      type: "redirect",
      to: "/hi/account",
    });
    expect(evaluateAccess("/hi/account", "", customerToken, NOW)).toEqual({ type: "allow" });
    expect(evaluateAccess("/hi", "", null, NOW)).toEqual({ type: "allow" });
  });

  it("does not treat look-alike paths as protected", () => {
    expect(evaluateAccess("/accounts-info", "", null, NOW)).toEqual({ type: "allow" });
    expect(evaluateAccess("/administrator", "", null, NOW)).toEqual({ type: "allow" });
    expect(evaluateAccess("/history", "", null, NOW)).toEqual({ type: "allow" });
  });
});
