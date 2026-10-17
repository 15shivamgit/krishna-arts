import { formatINR } from "@/lib/money";

// Daily sales for the last 30 India days as a plain SVG bar chart: no chart library, no
// JavaScript, so the dashboard stays light (14-performance-and-motion.md). Each bar has a tooltip,
// and the same numbers are in a table for screen readers.

function label(day: string): string {
  return new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function SalesChart({ data }: { data: { day: string; total: number }[] }) {
  const max = Math.max(...data.map((point) => point.total), 1);
  const width = 600;
  const height = 180;
  const gap = 4;
  const barWidth = (width - gap * (data.length - 1)) / data.length;
  const total = data.reduce((sum, point) => sum + point.total, 0);

  return (
    <figure className="space-y-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-secondary">Sales, last 30 days</span>
        <span className="text-sm tabular-nums text-muted-foreground">{formatINR(total)}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height + 22}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Daily sales for the last 30 days, ${formatINR(total)} in total`}
      >
        <line x1="0" x2={width} y1={height} y2={height} className="stroke-border" strokeWidth="1" />
        {data.map((point, index) => {
          const barHeight = point.total > 0 ? Math.max((point.total / max) * (height - 8), 3) : 0;
          const x = index * (barWidth + gap);
          return (
            <g key={point.day}>
              <rect
                x={x}
                y={height - barHeight}
                width={barWidth}
                height={barHeight}
                rx="2"
                className="fill-primary"
              >
                <title>{`${label(point.day)}: ${formatINR(point.total)}`}</title>
              </rect>
              {/* Weekly labels counted back from today, so the last bar is always labelled. */}
              {(data.length - 1 - index) % 7 === 0 && index > 0 ? (
                <text
                  x={x + barWidth / 2}
                  y={height + 16}
                  textAnchor="middle"
                  className="fill-muted-foreground"
                  fontSize="11"
                >
                  {label(point.day)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>Daily sales</caption>
        <tbody>
          {data.map((point) => (
            <tr key={point.day}>
              <th scope="row">{label(point.day)}</th>
              <td>{formatINR(point.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
