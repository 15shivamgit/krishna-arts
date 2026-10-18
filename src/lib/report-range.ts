// Dashboard sales report periods (owner request 2026-10-18). Days are India days; `to` is
// exclusive. Ranges up to 62 days chart by day, longer ones by month.

export const REPORT_PERIODS = [
  "today",
  "7d",
  "30d",
  "month",
  "lastMonth",
  "year",
  "custom",
] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export const PERIOD_LABELS: Record<ReportPeriod, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
  lastMonth: "Last month",
  year: "This year",
  custom: "Choose dates",
};

export interface ReportRange {
  period: ReportPeriod;
  /** First instant (start of the first India day). */
  from: Date;
  /** First instant after the range (start of the day after the last one). */
  to: Date;
  /** "2026-10-01" and "2026-10-18": the first and last India day, for date inputs and links. */
  fromDay: string;
  toDay: string;
  grouping: "day" | "month";
}

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-10-16" for the India calendar day of an instant. */
export function indiaDay(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Start of an India day ("2026-10-16") as a UTC instant. */
export function indiaDayStart(day: string): Date {
  return new Date(`${day}T00:00:00.000+05:30`);
}

function addDays(day: string, days: number): string {
  return indiaDay(new Date(indiaDayStart(day).getTime() + days * DAY_MS + DAY_MS / 2));
}

function isRealDay(value: string | undefined): value is string {
  return Boolean(value && DAY_PATTERN.test(value) && indiaDay(indiaDayStart(value)) === value);
}

function range(period: ReportPeriod, fromDay: string, toDay: string): ReportRange {
  const days =
    Math.round((indiaDayStart(toDay).getTime() - indiaDayStart(fromDay).getTime()) / DAY_MS) + 1;
  return {
    period,
    from: indiaDayStart(fromDay),
    to: indiaDayStart(addDays(toDay, 1)),
    fromDay,
    toDay,
    grouping: days <= 62 ? "day" : "month",
  };
}

/**
 * The range for the dashboard filters. "Choose dates" needs two real days (swapped when given
 * backwards); anything missing or unknown falls back to the last 30 days.
 */
export function resolveReportRange(
  params: { period?: string | undefined; from?: string | undefined; to?: string | undefined },
  now: Date = new Date(),
): ReportRange {
  const today = indiaDay(now);
  const period = (REPORT_PERIODS as readonly string[]).includes(params.period ?? "")
    ? (params.period as ReportPeriod)
    : "30d";
  switch (period) {
    case "today":
      return range(period, today, today);
    case "7d":
      return range(period, addDays(today, -6), today);
    case "month":
      return range(period, `${today.slice(0, 7)}-01`, today);
    case "lastMonth": {
      const lastDay = addDays(`${today.slice(0, 7)}-01`, -1);
      return range(period, `${lastDay.slice(0, 7)}-01`, lastDay);
    }
    case "year":
      return range(period, `${today.slice(0, 4)}-01-01`, today);
    case "custom":
      if (isRealDay(params.from) && isRealDay(params.to)) {
        const [a, b] = [params.from, params.to].sort();
        return range(period, a!, b!);
      }
      return range("30d", addDays(today, -29), today);
    default:
      return range("30d", addDays(today, -29), today);
  }
}

/** Every bucket key of the range in order: India days ("2026-10-16") or months ("2026-10"). */
export function rangeBuckets(range: ReportRange): string[] {
  const keys: string[] = [];
  if (range.grouping === "day") {
    for (let day = range.fromDay; day <= range.toDay; day = addDays(day, 1)) keys.push(day);
    return keys;
  }
  for (let month = range.fromDay.slice(0, 7); month <= range.toDay.slice(0, 7);) {
    keys.push(month);
    const [y, m] = month.split("-").map(Number) as [number, number];
    month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  return keys;
}

/** The bucket an instant falls in. */
export function bucketOf(range: ReportRange, at: Date): string {
  const day = indiaDay(at);
  return range.grouping === "day" ? day : day.slice(0, 7);
}
