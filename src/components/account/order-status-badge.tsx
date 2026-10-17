import type { CustomStatus, OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const TONE: Record<OrderStatus, string> = {
  PENDING: "border-warning text-warning",
  PLACED: "border-primary text-primary",
  PACKED: "border-primary text-primary",
  SHIPPED: "border-primary text-primary",
  DELIVERED: "border-success text-success",
  CANCELLED: "border-destructive text-destructive",
};

const CUSTOM_TONE: Record<CustomStatus, string> = {
  REQUESTED: "border-border text-muted-foreground",
  QUOTED: "border-warning text-warning",
  ACCEPTED: "border-primary text-primary",
  IN_PROGRESS: "border-primary text-primary",
  READY: "border-warning text-warning",
  SHIPPED: "border-primary text-primary",
  DELIVERED: "border-success text-success",
  DECLINED: "border-border text-muted-foreground",
  CANCELLED: "border-destructive text-destructive",
};

const chipClass = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";

/** The customer-facing status chip (labels come from the `orders` messages). */
export function OrderStatusChip({ status, label }: { status: OrderStatus; label: string }) {
  return <span className={cn(chipClass, TONE[status])}>{label}</span>;
}

/** Custom request status chip (labels come from the `custom` messages). */
export function CustomStatusChip({ status, label }: { status: CustomStatus; label: string }) {
  return <span className={cn(chipClass, CUSTOM_TONE[status])}>{label}</span>;
}

const STEPS: OrderStatus[] = ["PLACED", "PACKED", "SHIPPED", "DELIVERED"];
const CUSTOM_STEPS: CustomStatus[] = ["ACCEPTED", "IN_PROGRESS", "READY", "SHIPPED", "DELIVERED"];

/** Placed -> Packed -> Shipped -> Delivered, with the dates reached (a skipped step shows done). */
export function OrderProgress(props: {
  status: OrderStatus;
  labels: Record<OrderStatus, string>;
  dates: Partial<Record<OrderStatus, string>>;
  title: string;
}) {
  return <StepProgress steps={STEPS} {...props} />;
}

/** Advance paid -> Being painted -> Ready -> Shipped -> Delivered. */
export function CustomProgress(props: {
  status: CustomStatus;
  labels: Record<CustomStatus, string>;
  dates: Partial<Record<CustomStatus, string>>;
  title: string;
}) {
  return <StepProgress steps={CUSTOM_STEPS} {...props} />;
}

function StepProgress<T extends string>({
  steps: STEPS,
  status,
  labels,
  dates,
  title,
}: {
  steps: T[];
  status: T;
  labels: Record<T, string>;
  dates: Partial<Record<T, string>>;
  title: string;
}) {
  const reached = STEPS.indexOf(status);
  return (
    <ol
      aria-label={title}
      className={cn("grid gap-1", STEPS.length === 5 ? "grid-cols-5" : "grid-cols-4")}
    >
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
