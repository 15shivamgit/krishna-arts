import { formatINR } from "@/lib/money";

// Sales per India day or month as a plain SVG bar chart: no chart library, no JavaScript, so the
// dashboard stays light (14-performance-and-motion.md). Each bar has a tooltip, and the same
// numbers are in a table for screen readers.

function label(key: string, grouping: "day" | "month"): string {
  return grouping === "day"
    ? new Date(`${key}T12:00:00+05:30`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      })
    : new Date(`${key}-15T12:00:00+05:30`).toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      });
}

export function SalesChart({
  data,
  title,
  grouping,
}: {
  data: { key: string; total: number }[];
  title: string;
  grouping: "day" | "month";
}) {
  const max = Math.max(...data.map((point) => point.total), 1);
  const width = 600;
  const height = 180;
  const gap = data.length > 40 ? 2 : 4;
  const barWidth = Math.max((width - gap * (data.length - 1)) / data.length, 1);
  const total = data.reduce((sum, point) => sum + point.total, 0);
  // About six labels, counted back from the last bar so it is always labelled.
  const every = Math.max(Math.ceil(data.length / 6), 1);

  return (
    <figure className="space-y-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-secondary">{title}</span>
        <span className="text-sm tabular-nums text-muted-foreground">{formatINR(total)}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height + 22}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${title}, ${formatINR(total)} in total`}
      >
        <line x1="0" x2={width} y1={height} y2={height} className="stroke-border" strokeWidth="1" />
        {data.map((point, index) => {
          const barHeight = point.total > 0 ? Math.max((point.total / max) * (height - 8), 3) : 0;
          const x = index * (barWidth + gap);
          return (
            <g key={point.key}>
              <rect
                x={x}
                y={height - barHeight}
                width={barWidth}
                height={barHeight}
                rx="2"
                className="fill-primary"
              >
                <title>{`${label(point.key, grouping)}: ${formatINR(point.total)}`}</title>
              </rect>
              {(data.length - 1 - index) % every === 0 ? (
                <text
                  x={Math.min(Math.max(x + barWidth / 2, 18), width - 18)}
                  y={height + 16}
                  textAnchor="middle"
                  className="fill-muted-foreground"
                  fontSize="11"
                >
                  {label(point.key, grouping)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((point) => (
            <tr key={point.key}>
              <th scope="row">{label(point.key, grouping)}</th>
              <td>{formatINR(point.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
