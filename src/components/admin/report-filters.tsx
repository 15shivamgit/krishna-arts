"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PERIOD_LABELS, REPORT_PERIODS, type ReportPeriod } from "@/lib/report-range";

/**
 * Dashboard sales filters (owner request 2026-10-18): a period, own dates for "Choose dates", and
 * a category (sub-categories with a dash). They live in the address, so a report can be bookmarked.
 */
export function ReportFilters({
  period,
  fromDay,
  toDay,
  categoryId,
  categories,
}: {
  period: ReportPeriod;
  fromDay: string;
  toDay: string;
  categoryId: string;
  categories: { id: string; nameEn: string; parentId: string | null }[];
}) {
  const router = useRouter();
  const [state, setState] = useState({ period, from: fromDay, to: toDay, category: categoryId });

  function show(next: typeof state) {
    const query = new URLSearchParams({ period: next.period });
    if (next.period === "custom") {
      query.set("from", next.from);
      query.set("to", next.to);
    }
    if (next.category) query.set("category", next.category);
    router.push(`/admin?${query}#sales-report`, { scroll: false });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    show(state);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Period</span>
        <Select
          value={state.period}
          onChange={(event) => {
            const next = { ...state, period: event.target.value as ReportPeriod };
            setState(next);
            // A preset shows at once; own dates wait for the Show button.
            if (next.period !== "custom") show(next);
          }}
          className="w-44"
        >
          {REPORT_PERIODS.map((value) => (
            <option key={value} value={value}>
              {PERIOD_LABELS[value]}
            </option>
          ))}
        </Select>
      </label>
      {state.period === "custom" ? (
        <>
          <label className="space-y-1 text-sm">
            <span className="block font-medium">From</span>
            <Input
              type="date"
              value={state.from}
              onChange={(event) => setState({ ...state, from: event.target.value })}
              className="w-40"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="block font-medium">To</span>
            <Input
              type="date"
              value={state.to}
              onChange={(event) => setState({ ...state, to: event.target.value })}
              className="w-40"
            />
          </label>
        </>
      ) : null}
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Category</span>
        <Select
          value={state.category}
          onChange={(event) => {
            const next = { ...state, category: event.target.value };
            setState(next);
            if (next.period !== "custom") show(next);
          }}
          className="w-48"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.parentId ? "— " : ""}
              {category.nameEn}
            </option>
          ))}
        </Select>
      </label>
      {state.period === "custom" ? <Button type="submit">Show</Button> : null}
    </form>
  );
}
