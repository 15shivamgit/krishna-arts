import { describe, expect, it } from "vitest";
import {
  advanceAmount,
  canMoveCustom,
  canMoveOrder,
  canQuote,
  isCustomCancellable,
  isOrderCancellable,
  nextCustomStatuses,
  nextOrderStatuses,
} from "@/lib/order-status";
import { customerChangeProblem } from "@/services/customers";

describe("order status rules", () => {
  it("moves forward only, skipping allowed", () => {
    expect(nextOrderStatuses("PLACED")).toEqual(["PACKED", "SHIPPED", "DELIVERED"]);
    expect(nextOrderStatuses("SHIPPED")).toEqual(["DELIVERED"]);
    expect(canMoveOrder("PLACED", "SHIPPED")).toBe(true);
    expect(canMoveOrder("SHIPPED", "PACKED")).toBe(false);
    expect(canMoveOrder("PACKED", "PACKED")).toBe(false);
  });

  it("unpaid, delivered and cancelled orders cannot be moved", () => {
    expect(nextOrderStatuses("PENDING")).toEqual([]);
    expect(nextOrderStatuses("DELIVERED")).toEqual([]);
    expect(nextOrderStatuses("CANCELLED")).toEqual([]);
    expect(canMoveOrder("PENDING", "PLACED")).toBe(false);
  });

  it("only orders not yet shipped can be cancelled", () => {
    expect(isOrderCancellable("PLACED")).toBe(true);
    expect(isOrderCancellable("PACKED")).toBe(true);
    expect(isOrderCancellable("SHIPPED")).toBe(false);
    expect(isOrderCancellable("PENDING")).toBe(false);
  });
});

describe("custom request rules", () => {
  it("work steps start after the advance and need full payment to ship", () => {
    expect(nextCustomStatuses("REQUESTED", true)).toEqual([]);
    expect(nextCustomStatuses("ACCEPTED", false)).toEqual(["IN_PROGRESS", "READY"]);
    expect(nextCustomStatuses("READY", false)).toEqual([]);
    expect(nextCustomStatuses("READY", true)).toEqual(["SHIPPED", "DELIVERED"]);
    expect(canMoveCustom("IN_PROGRESS", "ACCEPTED", true)).toBe(false);
  });

  it("quotes only before acceptance; cancel any time before shipping", () => {
    expect(canQuote("REQUESTED")).toBe(true);
    expect(canQuote("QUOTED")).toBe(true);
    expect(canQuote("ACCEPTED")).toBe(false);
    expect(isCustomCancellable("READY")).toBe(true);
    expect(isCustomCancellable("SHIPPED")).toBe(false);
    expect(isCustomCancellable("DECLINED")).toBe(false);
  });

  it("advance is rounded to whole rupees", () => {
    expect(advanceAmount(1_250_000, 50)).toBe(625_000);
    expect(advanceAmount(1_000_050, 33)).toBe(330_000);
  });
});

describe("admin role guard", () => {
  const admin = { role: "ADMIN" as const, isActive: true };
  it("nobody removes their own role or deactivates themselves", () => {
    expect(
      customerChangeProblem({
        actorId: "a",
        targetId: "a",
        current: admin,
        change: { role: "CUSTOMER" },
        activeAdmins: 3,
      }),
    ).toMatch(/own admin role/);
    expect(
      customerChangeProblem({
        actorId: "a",
        targetId: "a",
        current: admin,
        change: { isActive: false },
        activeAdmins: 3,
      }),
    ).toMatch(/own account/);
  });

  it("the last active admin can never be removed or deactivated", () => {
    for (const change of [{ role: "CUSTOMER" as const }, { isActive: false }]) {
      expect(
        customerChangeProblem({
          actorId: "a",
          targetId: "b",
          current: admin,
          change,
          activeAdmins: 1,
        }),
      ).toMatch(/last active admin/);
      expect(
        customerChangeProblem({
          actorId: "a",
          targetId: "b",
          current: admin,
          change,
          activeAdmins: 2,
        }),
      ).toBeNull();
    }
    // Deactivating a customer or promoting someone never needs the guard.
    expect(
      customerChangeProblem({
        actorId: "a",
        targetId: "c",
        current: { role: "CUSTOMER", isActive: true },
        change: { isActive: false },
        activeAdmins: 1,
      }),
    ).toBeNull();
  });
});
