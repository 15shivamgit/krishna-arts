import type { Metadata } from "next";
import { ComingNext } from "@/components/admin/coming-next";

export const metadata: Metadata = { title: "Custom requests" };

export default function AdminCustomrequestsPage() {
  return (
    <ComingNext
      title="Custom requests"
      what="Quotes and progress for custom paintings come in the next phase."
    />
  );
}
