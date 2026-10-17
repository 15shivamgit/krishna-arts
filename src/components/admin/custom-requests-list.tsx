"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { DataTable, type Column } from "@/components/admin/data-table";
import { ExportMenu } from "@/components/admin/export-menu";
import { CustomStatusBadge } from "@/components/admin/status-badge";
import { usePagedList } from "@/components/admin/use-paged-list";
import { useUrlFilters } from "@/components/admin/use-url-filters";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatINR } from "@/lib/money";
import { CUSTOM_STATUS_LABELS } from "@/lib/order-status";
import type { AdminCustomRow } from "@/services/admin-custom-requests";

const KEYS = ["search", "status"] as const;

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function budgetText(row: { budgetMin: number | null; budgetMax: number | null }): string {
  if (row.budgetMin && row.budgetMax)
    return `${formatINR(row.budgetMin)} – ${formatINR(row.budgetMax)}`;
  if (row.budgetMax) return `up to ${formatINR(row.budgetMax)}`;
  if (row.budgetMin) return `from ${formatINR(row.budgetMin)}`;
  return "Not given";
}

export function CustomRequestsList() {
  const { filters, query, set, active } = useUrlFilters(KEYS);
  const list = usePagedList<AdminCustomRow>("/api/admin/custom-requests", query);

  const number = (row: AdminCustomRow) => (
    <Link
      href={`/admin/custom-requests/${row.id}`}
      className="font-medium text-secondary hover:underline"
    >
      {row.requestNumber}
    </Link>
  );

  const columns: Column<AdminCustomRow>[] = [
    { key: "number", header: "Request", cell: number },
    {
      key: "date",
      header: "Date",
      cell: (row) => shortDate(row.createdAt),
      className: "whitespace-nowrap",
    },
    { key: "customer", header: "Customer", cell: (row) => row.customerName },
    {
      key: "budget",
      header: "Budget",
      showFrom: "md",
      cell: (row) => budgetText(row),
      className: "text-xs",
    },
    {
      key: "needed",
      header: "Needed by",
      showFrom: "lg",
      cell: (row) => (row.neededBy ? shortDate(row.neededBy) : "-"),
    },
    { key: "status", header: "Status", cell: (row) => <CustomStatusBadge status={row.status} /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={filters.search}
            onChange={(event) => set("search", event.target.value)}
            placeholder="Request number or customer"
            aria-label="Search custom requests"
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select
            value={filters.status}
            onChange={(event) => set("status", event.target.value)}
            aria-label="Status"
            className="sm:w-56"
          >
            <option value="">All statuses</option>
            {Object.entries(CUSTOM_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <ExportMenu resource="custom-requests" filters={query} />
        </div>
      </div>

      <DataTable
        caption="Custom requests"
        columns={columns}
        rows={list.rows}
        rowKey={(row) => row.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        hasMore={list.hasMore}
        loadingMore={list.loadingMore}
        onLoadMore={list.loadMore}
        empty={
          active
            ? { title: "No requests match these filters." }
            : {
                title: "No custom requests yet.",
                description: "Requests from the Custom order page appear here.",
              }
        }
        card={(row) => (
          <Link href={`/admin/custom-requests/${row.id}`} className="block space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-secondary">{row.requestNumber}</span>
              <span className="text-xs text-muted-foreground">{shortDate(row.createdAt)}</span>
            </div>
            <p className="text-sm">{row.customerName}</p>
            <div className="flex flex-wrap items-center gap-2">
              <CustomStatusBadge status={row.status} />
              <span className="text-xs text-muted-foreground">{budgetText(row)}</span>
            </div>
          </Link>
        )}
      />
    </div>
  );
}
