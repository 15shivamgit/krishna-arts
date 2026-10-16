import { describe, expect, it } from "vitest";
import { formatSequence, istYear, nextSequence } from "@/services/sequences";
import { hasDatabase, rolledBack } from "../helpers/db";

describe("formatSequence and istYear", () => {
  it("formats order, custom request and certificate numbers", () => {
    expect(formatSequence("order", 2026, 1)).toBe("KA-2026-000001");
    expect(formatSequence("custom", 2026, 12)).toBe("KAC-2026-0012");
    expect(formatSequence("certificate", 2026, 7)).toBe("KA-COA-2026-000007");
  });

  it("rolls the year over at midnight IST, not UTC", () => {
    // 31 Dec 2026 19:00 UTC is already 1 Jan 2027 00:30 in India.
    expect(istYear(new Date("2026-12-31T19:00:00Z"))).toBe(2027);
    expect(istYear(new Date("2026-12-31T18:00:00Z"))).toBe(2026);
  });
});

describe.skipIf(!hasDatabase)("nextSequence", () => {
  it("hands out consecutive numbers inside a transaction", async () => {
    const [first, second] = await rolledBack(async (tx) => [
      await nextSequence(tx, "order"),
      await nextSequence(tx, "order"),
    ]);
    const n = (value: string) => Number(value.split("-").at(-1));
    expect(n(second!)).toBe(n(first!) + 1);
  });
});

describe.skipIf(!hasDatabase)("database CHECK constraints", () => {
  it("refuse negative stock and a total that is not subtotal + shipping", async () => {
    await expect(
      rolledBack(async (tx) => {
        const painting = await tx.painting.findFirstOrThrow({ select: { id: true } });
        await tx.painting.update({ where: { id: painting.id }, data: { stock: -1 } });
      }),
    ).rejects.toThrow();
    await expect(
      rolledBack(async (tx) => {
        const order = await tx.order.findFirstOrThrow({ select: { id: true } });
        await tx.order.update({ where: { id: order.id }, data: { total: 1 } });
      }),
    ).rejects.toThrow();
  });
});
