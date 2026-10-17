import { cn } from "@/lib/utils";

/** A small ring spinner. `label` is read by screen readers; pass "" when nearby text says it. */
export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex">
      <span
        aria-hidden
        className={cn(
          "size-8 animate-spin rounded-full border-2 border-border border-t-primary",
          className,
        )}
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
