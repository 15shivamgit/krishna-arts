import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CustomerActions } from "@/components/admin/customer-actions";
import { PageHeader } from "@/components/admin/page-header";
import {
  CustomStatusBadge,
  OrderStatusBadge,
  PaymentBadge,
  StatusBadge,
} from "@/components/admin/status-badge";
import { countryName } from "@/lib/countries";
import { AppError } from "@/lib/errors";
import { formatINR } from "@/lib/money";
import type { CustomStatus, OrderStatus } from "@/lib/order-status";
import { getCurrentUser } from "@/lib/session";
import { getAdminCustomer, type AdminCustomerDetail } from "@/services/customers";

export const metadata: Metadata = { title: "Customer" };

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 md:p-5">
      <h2 className="text-base font-semibold text-secondary">{title}</h2>
      {children}
    </section>
  );
}

function date(iso: string | null): string {
  return iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "Never";
}

export default async function AdminCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let customer: AdminCustomerDetail;
  try {
    customer = await getAdminCustomer(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const me = await getCurrentUser();

  return (
    <>
      <Link
        href="/admin/customers"
        className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All customers
      </Link>
      <PageHeader title={customer.name} description={customer.email} />
      <div className="mb-4 flex flex-wrap gap-2">
        {customer.role === "ADMIN" ? (
          <StatusBadge status="admin" />
        ) : (
          <StatusBadge status="customer" />
        )}
        {!customer.isActive ? <StatusBadge status="deactivated" /> : null}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr] [&>*]:min-w-0">
        <div className="space-y-4">
          <Panel title="Profile">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{customer.phone ?? "-"}</dd>
              <dt className="text-muted-foreground">Joined</dt>
              <dd>{date(customer.createdAt)}</dd>
              <dt className="text-muted-foreground">Last login</dt>
              <dd>{date(customer.lastLoginAt)}</dd>
              <dt className="text-muted-foreground">Orders</dt>
              <dd>{customer.orders}</dd>
              <dt className="text-muted-foreground">Total spent</dt>
              <dd className="tabular-nums">{formatINR(customer.totalSpent)}</dd>
            </dl>
          </Panel>
          <Panel title="Access">
            <CustomerActions
              id={customer.id}
              role={customer.role}
              isActive={customer.isActive}
              isSelf={me?.id === customer.id}
            />
          </Panel>
          <Panel title={`Addresses (${customer.addresses.length})`}>
            {customer.addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground">No saved addresses.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {customer.addresses.map((address) => (
                  <li key={address.id}>
                    <address className="not-italic">
                      {address.fullName}
                      {address.isDefault ? (
                        <span className="text-xs text-muted-foreground"> (default)</span>
                      ) : null}
                      <br />
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ""}
                      <br />
                      {address.city}, {address.state} {address.pincode},{" "}
                      {countryName(address.country, "en")}
                      <br />
                      {address.phone}
                    </address>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Orders">
            {customer.orderList.length === 0 ? (
              <p className="text-sm text-muted-foreground">No orders yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {customer.orderList.map((order) => (
                  <li key={order.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="font-medium text-secondary hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <span className="text-xs text-muted-foreground">{date(order.createdAt)}</span>
                    <span className="ml-auto tabular-nums">{formatINR(order.total)}</span>
                    <OrderStatusBadge status={order.status as OrderStatus} />
                    <PaymentBadge status={order.paymentStatus} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Custom requests">
            {customer.customRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No custom requests.</p>
            ) : (
              <ul className="divide-y divide-border">
                {customer.customRequests.map((request) => (
                  <li key={request.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <Link
                      href={`/admin/custom-requests/${request.id}`}
                      className="font-medium text-secondary hover:underline"
                    >
                      {request.requestNumber}
                    </Link>
                    <span className="text-xs text-muted-foreground">{date(request.createdAt)}</span>
                    <span className="ml-auto">
                      <CustomStatusBadge status={request.status as CustomStatus} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
