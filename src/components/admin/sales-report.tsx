import Link from "next/link";
import { ReportFilters } from "@/components/admin/report-filters";
import { SalesChart } from "@/components/admin/sales-chart";
import { formatINR } from "@/lib/money";
import { PERIOD_LABELS, type ReportRange } from "@/lib/report-range";
import type { SalesReport as Report } from "@/services/dashboard";

function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

/** Dashboard "Sales report": filters, four numbers, the chart and sales per category. */
export function SalesReport({
  report,
  range,
  category,
  categories,
}: {
  report: Report;
  range: ReportRange;
  category: { id: string; nameEn: string } | null;
  categories: { id: string; nameEn: string; parentId: string | null }[];
}) {
  const span =
    range.fromDay === range.toDay
      ? dayLabel(range.fromDay)
      : `${dayLabel(range.fromDay)} – ${dayLabel(range.toDay)}`;
  const top = Math.max(...report.byCategory.map((row) => row.total), 1);
  const ordersHref = `/admin/orders?payment=PAID&from=${range.fromDay}&to=${range.toDay}`;

  return (
    <section
      id="sales-report"
      aria-labelledby="sales-report-title"
      className="mt-4 scroll-mt-24 space-y-5 rounded-card border border-border bg-surface p-4 md:p-6"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="sales-report-title" className="text-lg font-semibold text-secondary">
            Sales report
          </h2>
          <p className="text-sm text-muted-foreground">
            {PERIOD_LABELS[range.period]} · {span}
            {category ? ` · ${category.nameEn}` : ""}
          </p>
        </div>
        <ReportFilters
          period={range.period}
          fromDay={range.fromDay}
          toDay={range.toDay}
          categoryId={category?.id ?? ""}
          categories={categories}
        />
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Sales", formatINR(report.total)],
          ["Paid orders", String(report.orders)],
          ["Paintings sold", String(report.paintingsSold)],
          ["Average order", formatINR(report.averageOrder)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-card border border-border p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-heading text-2xl tabular-nums text-secondary">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        {category
          ? "With a category: the value of its paintings sold (sub-categories included), before coupons and shipping. Custom orders are not counted."
          : report.customPayments > 0
            ? `Includes ${formatINR(report.customPayments)} from custom-order payments.`
            : "Paid orders that were not cancelled, plus custom-order payments."}{" "}
        <Link href={ordersHref} className="underline underline-offset-2">
          See the paid orders of these days
        </Link>
      </p>

      <SalesChart
        data={report.chart}
        grouping={range.grouping}
        title={range.grouping === "day" ? "Sales per day" : "Sales per month"}
      />

      <div>
        <h3 className="mb-2 font-sans text-sm font-semibold text-secondary">
          {category ? "By sub-category" : "By category"}
        </h3>
        {report.byCategory.length === 0 ? (
          <p className="text-sm text-muted-foreground">No paintings sold in this period.</p>
        ) : (
          <ul className="space-y-2">
            {report.byCategory.map((row) => (
              <li
                key={row.name}
                className="grid grid-cols-[8rem_1fr_auto] items-center gap-3 text-sm"
              >
                <span className="truncate">{row.name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${Math.max((row.total / top) * 100, 2)}%` }}
                  />
                </span>
                <span className="tabular-nums">
                  {formatINR(row.total)}{" "}
                  <span className="text-xs text-muted-foreground">({row.paintings})</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
