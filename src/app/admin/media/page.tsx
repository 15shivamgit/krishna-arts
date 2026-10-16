import type { Metadata } from "next";
import { MediaManager } from "@/components/admin/media-manager";
import { PageHeader } from "@/components/admin/page-header";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { listAdminMedia } from "@/services/media";

export const metadata: Metadata = { title: "Media" };

export default async function AdminMediaPage() {
  const items = await listAdminMedia();
  return (
    <>
      <PageHeader
        title="Media"
        description="News, melas and special visits for the About page and the home page's As seen in strip."
      />
      <MediaManager items={items} cloudinaryConfigured={isCloudinaryConfigured()} />
    </>
  );
}
