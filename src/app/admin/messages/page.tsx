import type { Metadata } from "next";
import { MessagesInbox } from "@/components/admin/messages-inbox";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Messages" };

export default function AdminMessagesPage() {
  return (
    <>
      <PageHeader
        title="Messages"
        description="Messages from the Contact page. New ones are at the top."
      />
      <MessagesInbox />
    </>
  );
}
