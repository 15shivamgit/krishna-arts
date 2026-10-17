import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomRequestsList } from "@/components/admin/custom-requests-list";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Custom requests" };

export default function AdminCustomRequestsPage() {
  return (
    <>
      <PageHeader
        title="Custom requests"
        description="Paintings customers asked you to make. Open one to send a quote or update its progress."
      />
      <Suspense>
        <CustomRequestsList />
      </Suspense>
    </>
  );
}
