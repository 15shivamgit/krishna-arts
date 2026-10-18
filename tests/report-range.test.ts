import { describe, expect, it } from "vitest";
import { bucketOf, rangeBuckets, resolveReportRange } from "@/lib/report-range";

// 19 October 2026, 00:30 in India (still 18 October in UTC).
const now = new Date("2026-10-18T19:00:00Z");

describe("resolveReportRange", () => {
  it("uses India days for the presets", () => {
    expect(resolveReportRange({ period: "today" }, now)).toMatchObject({
      fromDay: "2026-10-19",
      toDay: "2026-10-19",
      grouping: "day",
    });
    expect(resolveReportRange({ period: "7d" }, now)).toMatchObject({
      fromDay: "2026-10-13",
      toDay: "2026-10-19",
    });
    expect(resolveReportRange({ period: "month" }, now)).toMatchObject({
      fromDay: "2026-10-01",
      toDay: "2026-10-19",
    });
    expect(resolveReportRange({ period: "lastMonth" }, now)).toMatchObject({
      fromDay: "2026-09-01",
      toDay: "2026-09-30",
    });
    expect(resolveReportRange({ period: "year" }, now)).toMatchObject({
      fromDay: "2026-01-01",
      toDay: "2026-10-19",
      grouping: "month",
    });
  });

  it("the range runs from the start of the first day to the start of the day after the last", () => {
    const range = resolveReportRange({ period: "today" }, now);
    expect(range.from.toISOString()).toBe("2026-10-18T18:30:00.000Z");
    expect(range.to.toISOString()).toBe("2026-10-19T18:30:00.000Z");
  });

  it("custom dates: swapped when backwards; anything invalid falls back to 30 days", () => {
    expect(
      resolveReportRange({ period: "custom", from: "2026-10-10", to: "2026-10-01" }, now),
    ).toMatchObject({ period: "custom", fromDay: "2026-10-01", toDay: "2026-10-10" });
    expect(
      resolveReportRange({ period: "custom", from: "2026-02-30", to: "2026-03-01" }, now),
    ).toMatchObject({ period: "30d", fromDay: "2026-09-20", toDay: "2026-10-19" });
    expect(resolveReportRange({ period: "nonsense" }, now).period).toBe("30d");
    expect(resolveReportRange({}, now).period).toBe("30d");
  });
});

describe("buckets", () => {
  it("days for short ranges, months for long ones", () => {
    const week = resolveReportRange({ period: "7d" }, now);
    expect(rangeBuckets(week)).toHaveLength(7);
    expect(rangeBuckets(week).at(-1)).toBe("2026-10-19");
    expect(bucketOf(week, new Date("2026-10-18T19:00:00Z"))).toBe("2026-10-19");

    const year = resolveReportRange(
      { period: "custom", from: "2025-11-15", to: "2026-02-03" },
      now,
    );
    expect(year.grouping).toBe("month");
    expect(rangeBuckets(year)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});
