import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomersList } from "@/components/admin/customers-list";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Customers" };

export default function AdminCustomersPage() {
  return (
    <>
      <PageHeader
        title="Customers"
        description="Everyone with an account. Open one to see their orders, or to make them an admin."
      />
      <Suspense>
        <CustomersList />
      </Suspense>
    </>
  );
}
