import { describe, expect, it } from "vitest";
import { cmToInches, formatSize, sizeBucket } from "@/lib/size";

describe("formatSize", () => {
  it("shows cm and inches rounded to half an inch", () => {
    expect(formatSize(45.7, 61)).toBe("45.7 × 61 cm (18 × 24 in)");
    // 40 cm = 15.75 in, which is nearer 15.5 than 16.
    expect(formatSize(30, 40)).toBe("30 × 40 cm (12 × 15.5 in)");
  });

  it("rounds inches to the nearest half", () => {
    expect(cmToInches(50)).toBe(19.5);
    expect(cmToInches(2.54)).toBe(1);
  });
});

describe("sizeBucket", () => {
  it("uses the longer side with the documented limits", () => {
    expect(sizeBucket(30, 40)).toBe("small");
    expect(sizeBucket(40.5, 30)).toBe("medium");
    expect(sizeBucket(60, 75)).toBe("medium");
    expect(sizeBucket(60, 76)).toBe("large");
  });
});
