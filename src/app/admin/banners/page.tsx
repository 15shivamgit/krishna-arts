import type { Metadata } from "next";
import { BannersManager } from "@/components/admin/banners-manager";
import { PageHeader } from "@/components/admin/page-header";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { listAdminBanners } from "@/services/banners";

export const metadata: Metadata = { title: "Banners" };

export default async function AdminBannersPage() {
  const items = await listAdminBanners();
  return (
    <>
      <PageHeader title="Banners" description="The big photos at the top of the home page." />
      <BannersManager items={items} cloudinaryConfigured={isCloudinaryConfigured()} />
    </>
  );
}
