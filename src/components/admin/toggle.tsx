"use client";

import { cn } from "@/lib/utils";

/** On/off switch with a 44px tall hit area, for quick toggles in lists. */
export function Toggle({
  checked,
  label,
  onChange,
  disabled,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-2 text-sm disabled:opacity-50"
    >
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 rounded-full border border-border transition-colors duration-micro",
          checked ? "bg-primary" : "bg-surface-muted",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-[1.125rem] rounded-full bg-surface shadow transition-transform duration-micro",
            checked ? "translate-x-[1.375rem]" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}
