"use client";

import * as React from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { formatINR, rupeesToPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

export { rupeesToPaise };

/**
 * Rupee amount input: the owner types rupees ("18500"), the form converts to paise with
 * rupeesToPaise() before sending. Shows ₹ and the amount with Indian grouping (₹18,500) below.
 */
export const MoneyInput = React.forwardRef<
  HTMLInputElement,
  Omit<InputProps, "type" | "value"> & { value: string }
>(({ className, value, ...props }, ref) => {
  const paise = rupeesToPaise(value);
  return (
    <div className="space-y-1">
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 flex w-10 items-center justify-center text-muted-foreground"
        >
          ₹
        </span>
        <Input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          className={cn("pl-10 tabular-nums", className)}
          {...props}
        />
      </div>
      {paise !== null && paise >= 100_000 ? (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {formatINR(paise)}
        </p>
      ) : null}
    </div>
  );
});
MoneyInput.displayName = "MoneyInput";
