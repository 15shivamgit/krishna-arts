import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Loading placeholder with a soft shimmer sweep (transform only; off with reduced motion). */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        "skeleton relative overflow-hidden rounded-btn bg-surface-muted",
        "after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer",
        "after:bg-gradient-to-r after:from-transparent after:via-foreground/[0.06] after:to-transparent",
        className,
      )}
      {...props}
    />
  );
}
