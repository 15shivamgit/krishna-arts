import { describe, expect, it } from "vitest";
import { couponInputSchema } from "@/lib/validations/coupon";
import { paintingInputSchema } from "@/lib/validations/painting";

const issues = (result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) =>
  Object.fromEntries(
    (result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]),
  );

describe("coupon input", () => {
  it("normalises the code and keeps optional limits empty", () => {
    const parsed = couponInputSchema.parse({ code: " diwali 10 ", kind: "PERCENT", value: 10 });
    expect(parsed).toMatchObject({
      code: "DIWALI10",
      maxDiscount: null,
      minOrder: null,
      usageLimit: null,
      perCustomerLimit: null,
      firstOrderOnly: false,
      isActive: true,
      startsAt: null,
    });
  });

  it("checks the code, the percent range, a flat minimum and the dates", () => {
    expect(
      issues(couponInputSchema.safeParse({ code: "A!", kind: "PERCENT", value: 10 })).code,
    ).toBe("Use 3 to 30 letters, numbers or dashes, e.g. DIWALI10.");
    expect(
      issues(couponInputSchema.safeParse({ code: "BIG", kind: "PERCENT", value: 95 })).value,
    ).toBe("Use at most 90%.");
    expect(
      issues(couponInputSchema.safeParse({ code: "TINY", kind: "FLAT", value: 50 })).value,
    ).toBe("Use at least ₹1.");
    expect(
      issues(
        couponInputSchema.safeParse({
          code: "LATE",
          kind: "PERCENT",
          value: 10,
          startsAt: "2026-11-02T00:00",
          endsAt: "2026-11-01T00:00",
        }),
      ).endsAt,
    ).toBe("The end must be after the start.");
  });

  it("a flat coupon drops a maximum discount; dates are India time", () => {
    const parsed = couponInputSchema.parse({
      code: "FLAT500",
      kind: "FLAT",
      value: 50_000,
      maxDiscount: 100_000,
      startsAt: "2026-10-20T00:00",
    });
    expect(parsed.maxDiscount).toBeNull();
    expect(parsed.startsAt?.toISOString()).toBe("2026-10-19T18:30:00.000Z");
  });
});

describe("painting offer input", () => {
  const painting = {
    titleEn: "Ganesha",
    categoryId: "cat",
    price: 700_000,
    stock: 1,
    widthCm: 20,
    heightCm: 25,
    material: "Gold foil on board",
    dispatchDays: 3,
    isPublished: false,
  };

  it("accepts no offer, or one below the price", () => {
    expect(paintingInputSchema.parse(painting).offerPrice).toBeNull();
    expect(paintingInputSchema.parse({ ...painting, offerPrice: 599_900 }).offerPrice).toBe(
      599_900,
    );
  });

  it("refuses an offer at or above the price, dates without a price, and an end before the start", () => {
    expect(
      issues(paintingInputSchema.safeParse({ ...painting, offerPrice: 700_000 })).offerPrice,
    ).toBe("The offer price must be lower than the price.");
    expect(
      issues(paintingInputSchema.safeParse({ ...painting, offerEndsAt: "2026-10-30T00:00" }))
        .offerPrice,
    ).toBe("Enter the offer price, or clear the offer dates.");
    expect(
      issues(
        paintingInputSchema.safeParse({
          ...painting,
          offerPrice: 599_900,
          offerStartsAt: "2026-10-30T00:00",
          offerEndsAt: "2026-10-20T00:00",
        }),
      ).offerEndsAt,
    ).toBe("The offer must end after it starts.");
  });
});
