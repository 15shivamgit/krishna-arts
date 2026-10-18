import { describe, expect, it } from "vitest";
import { PRICE_RANGES, priceRangeHref, priceRangeLabel } from "@/lib/price-ranges";
import { shopQuerySchema } from "@/lib/validations/catalog";

describe("PRICE_RANGES", () => {
  it("cover every price once: each range ends a rupee before the next starts", () => {
    expect(PRICE_RANGES[0]!.min).toBeUndefined();
    expect(PRICE_RANGES.at(-1)!.max).toBeUndefined();
    for (let i = 1; i < PRICE_RANGES.length; i += 1) {
      expect(PRICE_RANGES[i]!.min).toBe(PRICE_RANGES[i - 1]!.max! + 1);
    }
  });
});

describe("priceRangeHref", () => {
  it("builds shop links the shop filters accept", () => {
    expect(priceRangeHref({ max: 9_999 })).toBe("/shop?maxPrice=9999");
    expect(priceRangeHref({ min: 10_000, max: 24_999 })).toBe(
      "/shop?minPrice=10000&maxPrice=24999",
    );
    expect(priceRangeHref({ min: 1_00_000 })).toBe("/shop?minPrice=100000");

    const query = new URLSearchParams(priceRangeHref({ min: 10_000, max: 24_999 }).split("?")[1]);
    const parsed = shopQuerySchema.parse(Object.fromEntries(query));
    expect(parsed).toMatchObject({ minPrice: 10_000, maxPrice: 24_999 });
  });
});

describe("priceRangeLabel", () => {
  it("shows round amounts in paise", () => {
    expect(priceRangeLabel({ max: 9_999 })).toEqual({ kind: "under", amount: 1_000_000 });
    expect(priceRangeLabel({ min: 10_000, max: 24_999 })).toEqual({
      kind: "between",
      from: 1_000_000,
      to: 2_500_000,
    });
    expect(priceRangeLabel({ min: 1_00_000 })).toEqual({ kind: "above", amount: 10_000_000 });
  });
});
