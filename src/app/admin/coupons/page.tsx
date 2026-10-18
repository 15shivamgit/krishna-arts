import type { Metadata } from "next";
import { CouponsManager } from "@/components/admin/coupons-manager";
import { PageHeader } from "@/components/admin/page-header";
import { listAdminCoupons } from "@/services/coupons";

export const metadata: Metadata = { title: "Coupons" };

export default async function AdminCouponsPage() {
  const items = await listAdminCoupons();
  return (
    <>
      <PageHeader
        title="Coupons"
        description="Discount codes buyers type at checkout: festival offers, a welcome discount on a first order."
      />
      <CouponsManager items={items} />
    </>
  );
}
