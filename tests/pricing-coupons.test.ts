import { describe, expect, it } from "vitest";
import {
  couponDiscount,
  couponProblem,
  normalizeCouponCode,
  type CouponContext,
  type CouponRule,
} from "@/lib/coupons";
import { effectivePrice, isOfferActive, percentOff } from "@/lib/pricing";

const day = (iso: string) => new Date(`${iso}T00:00:00+05:30`);
const base = { price: 700_000, offerPrice: 599_900, offerStartsAt: null, offerEndsAt: null };

describe("painting offers", () => {
  it("an open-ended offer below the price applies", () => {
    expect(isOfferActive(base)).toBe(true);
    expect(effectivePrice(base)).toBe(599_900);
  });

  it("only between its dates: from the start, until (not including) the end", () => {
    const dated = { ...base, offerStartsAt: day("2026-10-20"), offerEndsAt: day("2026-10-27") };
    expect(effectivePrice(dated, day("2026-10-19"))).toBe(700_000);
    expect(effectivePrice(dated, day("2026-10-20"))).toBe(599_900);
    expect(effectivePrice(dated, new Date(day("2026-10-27").getTime() - 1))).toBe(599_900);
    expect(effectivePrice(dated, day("2026-10-27"))).toBe(700_000);
  });

  it("ignores a missing offer or one that is not lower", () => {
    expect(effectivePrice({ ...base, offerPrice: null })).toBe(700_000);
    expect(effectivePrice({ ...base, offerPrice: 700_000 })).toBe(700_000);
  });

  it("percent off rounds down", () => {
    expect(percentOff(700_000, 599_900)).toBe(14);
    expect(percentOff(1_000_000, 900_000)).toBe(10);
    expect(percentOff(700_000, 700_000)).toBe(0);
  });
});

const rule: CouponRule = {
  kind: "PERCENT",
  value: 10,
  maxDiscount: null,
  minOrder: null,
  startsAt: null,
  endsAt: null,
  firstOrderOnly: false,
  usageLimit: null,
  perCustomerLimit: 1,
  isActive: true,
};
const context: CouponContext = {
  now: day("2026-10-25"),
  eligibleSubtotal: 1_650_000,
  hasPreviousOrder: false,
  totalUses: 0,
  customerUses: 0,
};

describe("coupon rules", () => {
  it("normalises what the buyer typed", () => {
    expect(normalizeCouponCode(" diwali 10 ")).toBe("DIWALI10");
  });

  it("a usable coupon has no problem", () => {
    expect(couponProblem(rule, context)).toBeNull();
  });

  it("names the first problem", () => {
    expect(couponProblem({ ...rule, isActive: false }, context)).toBe("inactive");
    expect(couponProblem({ ...rule, startsAt: day("2026-10-30") }, context)).toBe("notStarted");
    expect(couponProblem({ ...rule, endsAt: day("2026-10-25") }, context)).toBe("expired");
    expect(couponProblem({ ...rule, usageLimit: 50 }, { ...context, totalUses: 50 })).toBe(
      "usedUp",
    );
    expect(couponProblem(rule, { ...context, customerUses: 1 })).toBe("alreadyUsed");
    expect(
      couponProblem({ ...rule, perCustomerLimit: null }, { ...context, customerUses: 9 }),
    ).toBeNull();
    expect(
      couponProblem({ ...rule, firstOrderOnly: true }, { ...context, hasPreviousOrder: true }),
    ).toBe("firstOrderOnly");
    expect(couponProblem(rule, { ...context, eligibleSubtotal: 0 })).toBe("onlyOfferItems");
    expect(couponProblem({ ...rule, minOrder: 2_000_000 }, context)).toBe("minOrder");
  });
});

describe("coupon discount", () => {
  it("percentage of the eligible paintings, in whole rupees", () => {
    // 10% of ₹16,500 = ₹1,650.
    expect(couponDiscount(rule, 1_650_000, 10_000_000)).toBe(165_000);
    // 10% of ₹12,345.67 = ₹1,234.567 → ₹1,234.
    expect(couponDiscount(rule, 1_234_567, 10_000_000)).toBe(123_400);
  });

  it("percentage capped by the maximum discount", () => {
    expect(couponDiscount({ ...rule, maxDiscount: 100_000 }, 1_650_000, 10_000_000)).toBe(100_000);
  });

  it("flat amount, never more than the paintings or the ceiling", () => {
    const flat = { ...rule, kind: "FLAT" as const, value: 50_000 };
    expect(couponDiscount(flat, 1_650_000, 10_000_000)).toBe(50_000);
    expect(couponDiscount(flat, 30_000, 10_000_000)).toBe(30_000);
    expect(couponDiscount(flat, 1_650_000, 20_000)).toBe(20_000);
    expect(couponDiscount(flat, 1_650_000, -5)).toBe(0);
  });
});
