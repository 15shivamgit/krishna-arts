"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SortableListProps<T> {
  items: T[];
  getId: (item: T) => string;
  onReorder: (items: T[]) => void;
  renderItem: (item: T, index: number) => ReactNode;
  /** Accessible name for the list. */
  label: string;
  className?: string;
}

function move<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

/**
 * Reorderable list. Works with drag and drop on desktop and with Up/Down buttons everywhere
 * (keyboard, touch, screen readers), so reordering never depends on dragging.
 */
export function SortableList<T>({
  items,
  getId,
  onReorder,
  renderItem,
  label,
  className,
}: SortableListProps<T>) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <ul aria-label={label} className={cn("space-y-2", className)}>
      {items.map((item, index) => (
        <li
          key={getId(item)}
          draggable
          onDragStart={() => setDragIndex(index)}
          onDragOver={(event) => {
            event.preventDefault();
            setOverIndex(index);
          }}
          onDragEnd={() => {
            setDragIndex(null);
            setOverIndex(null);
          }}
          onDrop={(event) => {
            event.preventDefault();
            if (dragIndex !== null) onReorder(move(items, dragIndex, index));
            setDragIndex(null);
            setOverIndex(null);
          }}
          className={cn(
            "flex items-stretch gap-2 rounded-card border border-border bg-surface p-2",
            overIndex === index && dragIndex !== null && dragIndex !== index && "border-primary",
            dragIndex === index && "opacity-60",
          )}
        >
          <span
            aria-hidden
            className="hidden cursor-grab items-center text-muted-foreground sm:flex"
            title="Drag to reorder"
          >
            <GripVertical className="size-5" />
          </span>
          <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
          <div className="flex flex-col justify-center gap-1">
            <button
              type="button"
              aria-label={`Move item ${index + 1} up`}
              disabled={index === 0}
              onClick={() => onReorder(move(items, index, index - 1))}
              className="inline-flex size-9 items-center justify-center rounded-btn border border-border text-muted-foreground hover:bg-surface-muted disabled:opacity-40"
            >
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Move item ${index + 1} down`}
              disabled={index === items.length - 1}
              onClick={() => onReorder(move(items, index, index + 1))}
              className="inline-flex size-9 items-center justify-center rounded-btn border border-border text-muted-foreground hover:bg-surface-muted disabled:opacity-40"
            >
              <ArrowDown className="size-4" aria-hidden />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
