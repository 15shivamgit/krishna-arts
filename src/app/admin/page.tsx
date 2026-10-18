import {
  FolderTree,
  Image as ImageIcon,
  Mail,
  MessageSquareQuote,
  Newspaper,
  Palette,
  Settings,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { SalesReport } from "@/components/admin/sales-report";
import { CustomStatusBadge, OrderStatusBadge } from "@/components/admin/status-badge";
import { formatINR } from "@/lib/money";
import type { CustomStatus, OrderStatus } from "@/lib/order-status";
import { resolveReportRange } from "@/lib/report-range";
import { listAdminCategories } from "@/services/categories";
import { computeSalesReport, getDashboard } from "@/services/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

const SHORTCUTS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin/paintings/new", label: "Add a painting", icon: Palette },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/banners", label: "Home banners", icon: ImageIcon },
  { href: "/admin/media", label: "Media", icon: Newspaper },
  { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote },
  { href: "/admin/messages", label: "Messages", icon: Mail },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function Stat({
  label,
  value,
  href,
  highlight,
}: {
  label: string;
  value: ReactNode;
  href?: string;
  highlight?: boolean;
}) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={`mt-1 font-heading text-2xl tabular-nums md:text-3xl ${highlight ? "text-primary" : "text-secondary"}`}
      >
        {value}
      </p>
    </>
  );
  const className = `block rounded-card border bg-surface p-4 ${highlight ? "border-highlight" : "border-border"}`;
  return href ? (
    <Link
      href={href}
      className={`${className} transition-[transform,box-shadow] duration-standard ease-smooth hover:-translate-y-0.5 hover:shadow-md`}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// The cards are cached for 60 seconds and refreshed at once by any order or content change. The
// sales report follows the filters in the address (period, dates, category) and is always fresh.
export default async function AdminDashboard({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const range = resolveReportRange({
    period: one(params.period),
    from: one(params.from),
    to: one(params.to),
  });
  const categories = await listAdminCategories();
  const category = categories.find((item) => item.id === one(params.category)) ?? null;
  const [data, report] = await Promise.all([
    getDashboard(),
    computeSalesReport(range, category?.id),
  ]);

  return (
    <>
      <PageHeader title="Dashboard" description="Sales and what needs your attention today." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Orders to pack"
          value={data.ordersToPack}
          href="/admin/orders?status=PLACED"
          highlight={data.ordersToPack > 0}
        />
        <Stat
          label="Requests waiting for a quote"
          value={data.customWaitingQuote}
          href="/admin/custom-requests?status=REQUESTED"
          highlight={data.customWaitingQuote > 0}
        />
        <Stat
          label="Custom paintings to start"
          value={data.customWaitingWork}
          href="/admin/custom-requests?status=ACCEPTED"
          highlight={data.customWaitingWork > 0}
        />
        <Stat
          label="Unread messages"
          value={data.unreadMessages}
          href="/admin/messages"
          highlight={data.unreadMessages > 0}
        />
        <Stat label="Sales today" value={formatINR(data.sales.today)} />
        <Stat label="Sales this month" value={formatINR(data.sales.month)} />
        <Stat label="Sales all time" value={formatINR(data.sales.allTime)} />
        <Stat
          label="Paintings available / sold"
          value={`${data.paintingsAvailable} / ${data.paintingsSold}`}
          href="/admin/paintings"
        />
      </div>

      <SalesReport
        report={report}
        range={range}
        category={category}
        categories={categories.map(({ id, nameEn, parentId }) => ({ id, nameEn, parentId }))}
      />

      {data.warnings.length > 0 ? (
        <section className="mt-4 rounded-card border border-warning bg-surface p-4 md:p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <TriangleAlert className="size-5 text-warning" aria-hidden />
            To fix before launch
          </h2>
          <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {data.warnings.map((warning) => (
              <li key={warning.text}>
                <Link
                  href={warning.href}
                  className="inline-flex min-h-9 items-center underline underline-offset-2"
                >
                  {warning.text}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-card border border-border bg-surface p-4 md:p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-secondary">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm underline underline-offset-2">
              All orders
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {data.recentOrders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm hover:bg-surface-muted"
                  >
                    <span className="font-medium text-secondary">{order.orderNumber}</span>
                    <span className="min-w-0 flex-1 truncate">{order.customerName}</span>
                    <span className="tabular-nums">{formatINR(order.total)}</span>
                    <OrderStatusBadge status={order.status as OrderStatus} />
                    <span className="w-14 text-right text-xs text-muted-foreground">
                      {shortDate(order.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-card border border-border bg-surface p-4 md:p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-secondary">Recent custom requests</h2>
            <Link href="/admin/custom-requests" className="text-sm underline underline-offset-2">
              All requests
            </Link>
          </div>
          {data.recentCustom.length === 0 ? (
            <p className="text-sm text-muted-foreground">No custom requests yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {data.recentCustom.map((request) => (
                <li key={request.id}>
                  <Link
                    href={`/admin/custom-requests/${request.id}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm hover:bg-surface-muted"
                  >
                    <span className="font-medium text-secondary">{request.requestNumber}</span>
                    <span className="min-w-0 flex-1 truncate">{request.customerName}</span>
                    <CustomStatusBadge status={request.status as CustomStatus} />
                    <span className="w-14 text-right text-xs text-muted-foreground">
                      {shortDate(request.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 sm:grid-cols-4">
            {SHORTCUTS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex min-h-11 items-center gap-2 rounded-btn px-2 text-sm hover:bg-surface-muted"
              >
                <link.icon
                  className="size-4 shrink-0 text-secondary"
                  strokeWidth={1.5}
                  aria-hidden
                />
                {link.label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
