"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { DataTable, type Column } from "@/components/admin/data-table";
import { ExportMenu } from "@/components/admin/export-menu";
import { StatusBadge } from "@/components/admin/status-badge";
import { usePagedList } from "@/components/admin/use-paged-list";
import { useUrlFilters } from "@/components/admin/use-url-filters";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatINR } from "@/lib/money";
import type { AdminCustomerRow } from "@/services/customers";

const KEYS = ["search", "role"] as const;

function joined(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Badges({ row }: { row: AdminCustomerRow }) {
  return (
    <span className="flex flex-wrap gap-1">
      {row.role === "ADMIN" ? <StatusBadge status="admin" /> : null}
      {!row.isActive ? <StatusBadge status="deactivated" /> : null}
    </span>
  );
}

export function CustomersList() {
  const { filters, query, set, active } = useUrlFilters(KEYS);
  const list = usePagedList<AdminCustomerRow>("/api/admin/customers", query);

  const name = (row: AdminCustomerRow) => (
    <Link href={`/admin/customers/${row.id}`} className="block min-w-0 hover:underline">
      <span className="block truncate font-medium">{row.name}</span>
      <span className="block truncate text-xs text-muted-foreground">{row.email}</span>
    </Link>
  );

  const columns: Column<AdminCustomerRow>[] = [
    { key: "name", header: "Customer", cell: name, className: "max-w-[16rem]" },
    {
      key: "phone",
      header: "Phone",
      showFrom: "lg",
      cell: (row) => row.phone ?? "-",
      className: "text-xs",
    },
    { key: "orders", header: "Orders", align: "right", cell: (row) => row.orders },
    {
      key: "spent",
      header: "Spent",
      align: "right",
      showFrom: "md",
      cell: (row) => formatINR(row.totalSpent),
    },
    {
      key: "joined",
      header: "Joined",
      showFrom: "lg",
      cell: (row) => joined(row.createdAt),
      className: "text-xs",
    },
    { key: "role", header: "", cell: (row) => <Badges row={row} /> },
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
            placeholder="Name, email or phone"
            aria-label="Search customers"
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select
            value={filters.role}
            onChange={(event) => set("role", event.target.value)}
            aria-label="Role"
            className="sm:w-44"
          >
            <option value="">Everyone</option>
            <option value="CUSTOMER">Customers</option>
            <option value="ADMIN">Admins</option>
          </Select>
          <ExportMenu resource="customers" filters={query} />
        </div>
      </div>
      <DataTable
        caption="Customers"
        columns={columns}
        rows={list.rows}
        rowKey={(row) => row.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        hasMore={list.hasMore}
        loadingMore={list.loadingMore}
        onLoadMore={list.loadMore}
        empty={active ? { title: "Nobody matches these filters." } : { title: "No customers yet." }}
        card={(row) => (
          <div className="space-y-2">
            {name(row)}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span>
                {row.orders} order{row.orders === 1 ? "" : "s"}
              </span>
              <span className="tabular-nums">{formatINR(row.totalSpent)}</span>
              <Badges row={row} />
            </div>
          </div>
        )}
      />
    </div>
  );
}
