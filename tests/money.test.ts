import { describe, expect, it } from "vitest";
import { formatINR, fromPaise, toPaise } from "@/lib/money";

describe("toPaise", () => {
  it("converts whole and fractional rupees exactly", () => {
    expect(toPaise("1299")).toBe(129900);
    expect(toPaise("1299.5")).toBe(129950);
    expect(toPaise("0.07")).toBe(7);
    expect(toPaise(19.99)).toBe(1999);
  });

  it("avoids floating point drift", () => {
    // 0.29 * 100 === 28.999999999999996 in floating point.
    expect(toPaise(0.29)).toBe(29);
    expect(toPaise("1.15")).toBe(115);
  });

  it("rejects malformed amounts", () => {
    expect(() => toPaise("abc")).toThrow(RangeError);
    expect(() => toPaise("-5")).toThrow(RangeError);
    expect(() => toPaise("1.234")).toThrow(RangeError);
  });
});

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR(129900)).toBe("₹1,299");
    expect(formatINR(12345600)).toBe("₹1,23,456");
  });

  it("shows paise only when present", () => {
    expect(formatINR(129950)).toBe("₹1,299.50");
  });

  it("rejects non-integer paise", () => {
    expect(() => formatINR(10.5)).toThrow(RangeError);
  });
});

describe("fromPaise", () => {
  it("converts back to rupees", () => {
    expect(fromPaise(129950)).toBe(1299.5);
  });
});
