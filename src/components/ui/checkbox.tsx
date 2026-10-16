import * as React from "react";
import { cn } from "@/lib/utils";

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: React.ReactNode;
  description?: string;
}

/** Checkbox with a 44px tall hit area (label is part of the control). */
const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, description, id, ...props }, ref) => {
    const generated = React.useId();
    const inputId = id ?? generated;
    return (
      <div className={cn("flex min-h-11 items-start gap-3 py-2", className)}>
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
          {...props}
        />
        <label htmlFor={inputId} className="text-sm">
          <span className="font-medium text-foreground">{label}</span>
          {description ? (
            <span className="block text-xs text-muted-foreground">{description}</span>
          ) : null}
        </label>
      </div>
    );
  },
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
