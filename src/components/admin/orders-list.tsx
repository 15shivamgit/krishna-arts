"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { DataTable, type Column } from "@/components/admin/data-table";
import { ExportMenu } from "@/components/admin/export-menu";
import { OrderStatusBadge, PaymentBadge } from "@/components/admin/status-badge";
import { usePagedList } from "@/components/admin/use-paged-list";
import { useUrlFilters } from "@/components/admin/use-url-filters";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatINR } from "@/lib/money";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import type { AdminOrderRow } from "@/services/admin-orders";

const KEYS = ["search", "status", "payment", "zone", "from", "to"] as const;

export const ZONE_LABELS: Record<AdminOrderRow["zone"], string> = {
  BIHAR: "Bihar",
  REST_OF_INDIA: "Rest of India",
  INTERNATIONAL: "International",
};

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  });
}

export function OrdersList() {
  const { filters, query, set, active } = useUrlFilters(KEYS);
  const list = usePagedList<AdminOrderRow>("/api/admin/orders", query);

  const number = (row: AdminOrderRow) => (
    <Link href={`/admin/orders/${row.id}`} className="font-medium text-secondary hover:underline">
      {row.orderNumber}
    </Link>
  );

  const columns: Column<AdminOrderRow>[] = [
    { key: "number", header: "Order", cell: number },
    {
      key: "date",
      header: "Date",
      cell: (row) => shortDate(row.createdAt),
      className: "whitespace-nowrap",
    },
    {
      key: "customer",
      header: "Customer",
      cell: (row) => (
        <span className="block max-w-[14rem] truncate" title={row.customerEmail}>
          {row.customerName}
        </span>
      ),
    },
    { key: "total", header: "Total", align: "right", cell: (row) => formatINR(row.total) },
    {
      key: "payment",
      header: "Payment",
      showFrom: "lg",
      cell: (row) => <PaymentBadge status={row.paymentStatus} />,
    },
    { key: "status", header: "Status", cell: (row) => <OrderStatusBadge status={row.status} /> },
    {
      key: "zone",
      header: "Zone",
      showFrom: "lg",
      cell: (row) => ZONE_LABELS[row.zone],
      className: "text-xs",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={filters.search}
              onChange={(event) => set("search", event.target.value)}
              placeholder="Order number, name, email or phone"
              aria-label="Search orders"
              className="pl-9"
            />
          </div>
          <ExportMenu resource="orders" filters={query} />
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <Select
            value={filters.status}
            onChange={(event) => set("status", event.target.value)}
            aria-label="Status"
          >
            <option value="">All paid orders</option>
            {(["PLACED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"] as const).map((status) => (
              <option key={status} value={status}>
                {ORDER_STATUS_LABELS[status]}
              </option>
            ))}
            <option value="PENDING">Awaiting payment (unpaid)</option>
          </Select>
          <Select
            value={filters.payment}
            onChange={(event) => set("payment", event.target.value)}
            aria-label="Payment"
          >
            <option value="">Any payment</option>
            <option value="PAID">Paid</option>
            <option value="REFUNDED">Refunded</option>
            <option value="PENDING">Not paid</option>
            <option value="FAILED">Failed</option>
          </Select>
          <Select
            value={filters.zone}
            onChange={(event) => set("zone", event.target.value)}
            aria-label="Delivery zone"
          >
            <option value="">Any zone</option>
            {Object.entries(ZONE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <label className="flex flex-col text-xs text-muted-foreground">
            From
            <Input
              type="date"
              value={filters.from}
              onChange={(event) => set("from", event.target.value)}
            />
          </label>
          <label className="flex flex-col text-xs text-muted-foreground">
            To
            <Input
              type="date"
              value={filters.to}
              onChange={(event) => set("to", event.target.value)}
            />
          </label>
        </div>
      </div>

      <DataTable
        caption="Orders"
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
            ? {
                title: "No orders match these filters.",
                description: "Clear a filter to see more.",
              }
            : { title: "No orders yet.", description: "Paid orders from the website appear here." }
        }
        card={(row) => (
          <Link href={`/admin/orders/${row.id}`} className="block space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-secondary">{row.orderNumber}</span>
              <span className="text-xs text-muted-foreground">{shortDate(row.createdAt)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate">{row.customerName}</span>
              <span className="font-semibold tabular-nums">{formatINR(row.total)}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <OrderStatusBadge status={row.status} />
              <PaymentBadge status={row.paymentStatus} />
              <span className="text-xs text-muted-foreground">{ZONE_LABELS[row.zone]}</span>
            </div>
          </Link>
        )}
      />
    </div>
  );
}
