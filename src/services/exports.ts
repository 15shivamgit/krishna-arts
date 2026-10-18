import { formatIst, yesNo, type ExportTable } from "@/lib/export/table";
import { CUSTOM_STATUS_LABELS, ORDER_STATUS_LABELS } from "@/lib/order-status";
import type { Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import {
  adminCustomerQuerySchema,
  adminCustomQuerySchema,
  adminOrderQuerySchema,
} from "@/lib/validations/orders";
import { adminPaintingQuerySchema } from "@/lib/validations/painting";
import { adminOrderWhere } from "@/services/admin-orders";
import { listAdminCustomRequests } from "@/services/admin-custom-requests";
import { listAdminCustomers } from "@/services/customers";
import { listSubscribers } from "@/services/newsletter";
import { listAdminPaintings } from "@/services/paintings";

// Admin exports (csv / xlsx / pdf, from Kratavo). Each resource takes the same filters as its
// list screen, so the file matches what the admin sees. Rows are capped per file.

export const EXPORT_RESOURCES = [
  "orders",
  "paintings",
  "customers",
  "custom-requests",
  "subscribers",
] as const;
export type ExportResource = (typeof EXPORT_RESOURCES)[number];

export const EXPORT_ROW_LIMIT = 10_000;
const PAGE = 50;

async function collect<T>(
  fetchPage: (cursor: string | undefined) => Promise<Page<T>>,
): Promise<{ rows: T[]; capped: boolean }> {
  const rows: T[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await fetchPage(cursor);
    rows.push(...page.items);
    if (rows.length >= EXPORT_ROW_LIMIT && page.meta.hasMore) {
      return { rows: rows.slice(0, EXPORT_ROW_LIMIT), capped: true };
    }
    if (!page.meta.hasMore || !page.meta.nextCursor) return { rows, capped: false };
    cursor = page.meta.nextCursor;
  }
}

function subtitle(filters: Record<string, unknown>, capped: boolean): string {
  const parts = Object.entries(filters)
    .filter(
      ([key, value]) => value !== undefined && value !== "" && key !== "limit" && key !== "cursor",
    )
    .map(([key, value]) => `${key}: ${String(value)}`);
  const base = parts.length > 0 ? `Filters - ${parts.join(", ")}` : "All records";
  return capped ? `${base} (first ${EXPORT_ROW_LIMIT} rows only; narrow the filters)` : base;
}

async function ordersTable(query: Record<string, string>): Promise<ExportTable> {
  const filters = adminOrderQuerySchema.parse({ ...query, limit: PAGE });
  const where = adminOrderWhere(filters);
  const { rows, capped } = await collect(async (cursor) => {
    const found = await getPrisma().order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: PAGE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        user: { select: { name: true, email: true, phone: true } },
        items: { select: { titleSnapshot: true, quantity: true } },
      },
    });
    const hasMore = found.length > PAGE;
    const items = found.slice(0, PAGE);
    return { items, meta: { hasMore, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null } };
  });
  return {
    title: "Orders",
    subtitle: subtitle(filters, capped),
    columns: [
      { header: "Order", width: 18 },
      { header: "Date (IST)", width: 17 },
      { header: "Customer" },
      { header: "Email", pdf: false },
      { header: "Phone" },
      { header: "Paintings" },
      { header: "City", pdf: false },
      { header: "State" },
      { header: "Country", pdf: false },
      { header: "Zone", pdf: false },
      { header: "Subtotal", kind: "money", pdf: false },
      { header: "Shipping", kind: "money" },
      { header: "Discount", kind: "money", pdf: false },
      { header: "Coupon", pdf: false },
      { header: "Total", kind: "money" },
      { header: "Payment" },
      { header: "Status" },
      { header: "Courier", pdf: false },
      { header: "Tracking", pdf: false },
    ],
    rows: rows.map((order) => {
      const address = order.addressSnapshot as { city?: string; state?: string; country?: string };
      return [
        order.orderNumber,
        formatIst(order.createdAt),
        order.user.name,
        order.user.email,
        order.user.phone,
        order.items.map((item) => `${item.quantity} × ${item.titleSnapshot}`).join("; "),
        address.city ?? "",
        address.state ?? "",
        address.country ?? "",
        order.shippingZone,
        order.subtotal,
        order.shippingCharge,
        order.discount,
        order.couponCode ?? "",
        order.total,
        order.paymentStatus,
        ORDER_STATUS_LABELS[order.status],
        order.courierName,
        order.trackingNumber,
      ];
    }),
  };
}

async function paintingsTable(query: Record<string, string>): Promise<ExportTable> {
  const filters = adminPaintingQuerySchema.parse({ ...query, limit: PAGE });
  const { rows, capped } = await collect((cursor) => listAdminPaintings({ ...filters, cursor }));
  return {
    title: "Paintings",
    subtitle: subtitle(filters, capped),
    columns: [
      { header: "Title" },
      { header: "Title (Hindi)", pdf: false },
      { header: "Category" },
      { header: "Price", kind: "money" },
      { header: "Size" },
      { header: "Stock", kind: "number" },
      { header: "Published" },
      { header: "Featured" },
      { header: "Web address", pdf: false },
      { header: "Updated (IST)" },
    ],
    rows: rows.map((painting) => [
      painting.titleEn,
      painting.titleHi,
      painting.categoryName,
      painting.price,
      painting.size,
      painting.stock,
      yesNo(painting.isPublished),
      yesNo(painting.isFeatured),
      `/shop/${painting.slug}`,
      formatIst(new Date(painting.updatedAt)),
    ]),
  };
}

async function customersTable(query: Record<string, string>): Promise<ExportTable> {
  const filters = adminCustomerQuerySchema.parse({ ...query, limit: PAGE });
  const { rows, capped } = await collect((cursor) => listAdminCustomers({ ...filters, cursor }));
  return {
    title: "Customers",
    subtitle: subtitle(filters, capped),
    columns: [
      { header: "Name" },
      { header: "Email" },
      { header: "Phone" },
      { header: "Orders", kind: "number" },
      { header: "Total spent", kind: "money" },
      { header: "Joined (IST)" },
      { header: "Role" },
      { header: "Active" },
    ],
    rows: rows.map((customer) => [
      customer.name,
      customer.email,
      customer.phone,
      customer.orders,
      customer.totalSpent,
      formatIst(new Date(customer.createdAt)),
      customer.role === "ADMIN" ? "Admin" : "Customer",
      yesNo(customer.isActive),
    ]),
  };
}

async function customRequestsTable(query: Record<string, string>): Promise<ExportTable> {
  const filters = adminCustomQuerySchema.parse({ ...query, limit: PAGE });
  const { rows, capped } = await collect((cursor) =>
    listAdminCustomRequests({ ...filters, cursor }),
  );
  return {
    title: "Custom requests",
    subtitle: subtitle(filters, capped),
    columns: [
      { header: "Request" },
      { header: "Date (IST)" },
      { header: "Customer" },
      { header: "Email", pdf: false },
      { header: "Budget from", kind: "money" },
      { header: "Budget to", kind: "money" },
      { header: "Needed by" },
      { header: "Quoted price", kind: "money" },
      { header: "Status" },
    ],
    rows: rows.map((request) => [
      request.requestNumber,
      formatIst(new Date(request.createdAt)),
      request.customerName,
      request.customerEmail,
      request.budgetMin,
      request.budgetMax,
      request.neededBy,
      request.quotedPrice,
      CUSTOM_STATUS_LABELS[request.status],
    ]),
  };
}

async function subscribersTable(query: Record<string, string>): Promise<ExportTable> {
  const filters = { search: query.search?.trim() || undefined, limit: PAGE };
  const { rows, capped } = await collect((cursor) => listSubscribers({ ...filters, cursor }));
  return {
    title: "Newsletter subscribers",
    subtitle: subtitle(filters, capped),
    columns: [{ header: "Email" }, { header: "Language" }, { header: "Joined (IST)" }],
    rows: rows.map((row) => [
      row.email,
      row.locale === "hi" ? "Hindi" : "English",
      formatIst(new Date(row.createdAt)),
    ]),
  };
}

export async function buildExportTable(
  resource: ExportResource,
  query: Record<string, string>,
): Promise<ExportTable> {
  switch (resource) {
    case "orders":
      return ordersTable(query);
    case "paintings":
      return paintingsTable(query);
    case "customers":
      return customersTable(query);
    case "custom-requests":
      return customRequestsTable(query);
    case "subscribers":
      return subscribersTable(query);
  }
}
