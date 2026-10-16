import type { OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const TONE: Record<OrderStatus, string> = {
  PENDING: "border-warning text-warning",
  PLACED: "border-primary text-primary",
  PACKED: "border-primary text-primary",
  SHIPPED: "border-primary text-primary",
  DELIVERED: "border-success text-success",
  CANCELLED: "border-destructive text-destructive",
};

/** The customer-facing status chip (labels come from the `orders` messages). */
export function OrderStatusChip({ status, label }: { status: OrderStatus; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        TONE[status],
      )}
    >
      {label}
    </span>
  );
}

const STEPS: OrderStatus[] = ["PLACED", "PACKED", "SHIPPED", "DELIVERED"];

/** Placed -> Packed -> Shipped -> Delivered, with the dates reached (a skipped step shows done). */
export function OrderProgress({
  status,
  labels,
  dates,
  title,
}: {
  status: OrderStatus;
  labels: Record<OrderStatus, string>;
  dates: Partial<Record<OrderStatus, string>>;
  title: string;
}) {
  const reached = STEPS.indexOf(status);
  return (
    <ol aria-label={title} className="grid grid-cols-4 gap-1">
      {STEPS.map((step, index) => {
        const done = reached >= index;
        return (
          <li
            key={step}
            className="flex flex-col items-center gap-1 text-center"
            aria-current={reached === index ? "step" : undefined}
          >
            <span className="flex w-full items-center">
              <span
                className={cn(
                  "h-0.5 flex-1",
                  index === 0 ? "bg-transparent" : done ? "bg-primary" : "bg-border",
                )}
              />
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold",
                  done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface text-muted-foreground",
                )}
              >
                {index + 1}
              </span>
              <span
                className={cn(
                  "h-0.5 flex-1",
                  index === STEPS.length - 1
                    ? "bg-transparent"
                    : reached > index
                      ? "bg-primary"
                      : "bg-border",
                )}
              />
            </span>
            <span
              className={cn(
                "text-xs font-medium",
                done ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {labels[step]}
            </span>
            {dates[step] ? (
              <span className="text-[11px] text-muted-foreground">{dates[step]}</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
