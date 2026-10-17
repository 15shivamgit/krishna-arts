"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  id: string;
  label: string;
  /** Shown as a small marker on the tab, e.g. the number of fields with errors. */
  badge?: number;
  content: ReactNode;
}

interface TabsProps {
  items: TabItem[];
  defaultTab?: string;
  className?: string;
}

/**
 * Accessible tabs. Every panel stays mounted (just hidden) so form state and validation errors in
 * inactive tabs are not lost.
 */
export function Tabs({ items, defaultTab, className }: TabsProps) {
  const base = useId();
  const [active, setActive] = useState(defaultTab ?? items[0]?.id);

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (index + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
    const target = items[next];
    if (target) {
      setActive(target.id);
      document.getElementById(`${base}-tab-${target.id}`)?.focus();
    }
  }

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label="Sections"
        className="-mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 md:mx-0 md:px-0"
      >
        {items.map((item, index) => {
          const selected = item.id === active;
          return (
            <button
              key={item.id}
              id={`${base}-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${base}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(item.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "relative inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-medium",
                selected
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              {item.badge ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          id={`${base}-panel-${item.id}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${item.id}`}
          hidden={item.id !== active}
          className="pt-6"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
