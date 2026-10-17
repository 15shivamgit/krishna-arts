import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { SubscribersList } from "@/components/admin/subscribers-list";

export const metadata: Metadata = { title: "Subscribers" };

export default function AdminSubscribersPage() {
  return (
    <>
      <PageHeader
        title="Subscribers"
        description="People who joined from the website footer. Download the list to send them news of new paintings and melas."
      />
      <SubscribersList />
    </>
  );
}
