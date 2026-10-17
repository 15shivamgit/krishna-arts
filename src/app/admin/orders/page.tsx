import type { Metadata } from "next";
import { Suspense } from "react";
import { OrdersList } from "@/components/admin/orders-list";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Orders" };

export default function AdminOrdersPage() {
  return (
    <>
      <PageHeader
        title="Orders"
        description="Paid orders from the website. Open one to pack, ship or print the invoice."
      />
      <Suspense>
        <OrdersList />
      </Suspense>
    </>
  );
}
