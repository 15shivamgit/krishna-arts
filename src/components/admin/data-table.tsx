"use client";

import { Inbox, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Hide in the table below this breakpoint (the phone cards use `card` instead). */
  showFrom?: "always" | "md" | "lg";
  className?: string;
  align?: "left" | "right";
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Phone layout (below 640px): one card per row. */
  card: (row: T) => ReactNode;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  empty: { title: string; description?: string; action?: ReactNode };
  caption: string;
}

const SHOW_FROM: Record<NonNullable<Column<unknown>["showFrom"]>, string> = {
  always: "",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

/**
 * List with skeleton, error, empty state and cursor "Load more" (from Kratavo). Below 640px the
 * table becomes stacked cards, so nothing scrolls sideways on a phone (06-admin-module.md).
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  card,
  loading,
  error,
  onRetry,
  hasMore,
  loadingMore,
  onLoadMore,
  empty,
  caption,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className="space-y-2 rounded-card border border-border bg-surface p-4" aria-busy="true">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-card border border-destructive p-6 text-center">
        <p className="text-sm text-destructive">{error}</p>
        {onRetry ? (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border bg-surface p-10 text-center">
        <Inbox className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        <p className="font-medium">{empty.title}</p>
        {empty.description ? (
          <p className="max-w-sm text-sm text-muted-foreground">{empty.description}</p>
        ) : null}
        {empty.action}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-3 sm:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-card border border-border bg-surface p-3">
            {card(row)}
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-card border border-border bg-surface sm:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border bg-surface-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-4 py-3 font-medium",
                    SHOW_FROM[column.showFrom ?? "always"],
                    column.align === "right" && "text-right",
                    column.className,
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className="border-b border-border last:border-0">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-3 align-middle",
                      SHOW_FROM[column.showFrom ?? "always"],
                      column.align === "right" && "text-right",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hasMore ? (
        <div className="flex justify-center">
          <Button variant="outline" onClick={onLoadMore} disabled={loadingMore}>
            {loadingMore ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
