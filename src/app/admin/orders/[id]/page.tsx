import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/admin/order-view";
import { PageHeader } from "@/components/admin/page-header";
import { AppError } from "@/lib/errors";
import { getAdminOrder, type AdminOrderDetail } from "@/services/admin-orders";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let order: AdminOrderDetail;
  try {
    order = await getAdminOrder(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  return (
    <>
      <Link
        href="/admin/orders"
        className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All orders
      </Link>
      <PageHeader title={`Order ${order.orderNumber}`} />
      <OrderView initial={order} />
    </>
  );
}
