import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomRequestView } from "@/components/admin/custom-request-view";
import { PageHeader } from "@/components/admin/page-header";
import { AppError } from "@/lib/errors";
import { getAdminCustomRequest, type AdminCustomDetail } from "@/services/admin-custom-requests";
import { readAllSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Custom request" };

export default async function AdminCustomRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let request: AdminCustomDetail;
  try {
    request = await getAdminCustomRequest(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const settings = await readAllSettings();
  return (
    <>
      <Link
        href="/admin/custom-requests"
        className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All custom requests
      </Link>
      <PageHeader title={`Custom request ${request.requestNumber}`} />
      <CustomRequestView
        initial={request}
        defaults={{
          advancePercent: settings["custom.defaultAdvancePercent"],
          typicalDays: settings["custom.typicalDays"],
        }}
      />
    </>
  );
}
