import type { Metadata } from "next";
import { ComingNext } from "@/components/admin/coming-next";

export const metadata: Metadata = { title: "Customers" };

export default function AdminCustomersPage() {
  return (
    <ComingNext
      title="Customers"
      what="The customer list, their orders and admin roles come in the next phase."
    />
  );
}
