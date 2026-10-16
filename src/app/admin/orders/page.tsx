import type { Metadata } from "next";
import { ComingNext } from "@/components/admin/coming-next";

export const metadata: Metadata = { title: "Orders" };

export default function AdminOrdersPage() {
  return (
    <ComingNext
      title="Orders"
      what="Orders to pack and ship, with courier tracking and invoices, come in the next phase."
    />
  );
}
