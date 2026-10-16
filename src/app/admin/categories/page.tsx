import type { Metadata } from "next";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { PageHeader } from "@/components/admin/page-header";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { listAdminCategories } from "@/services/categories";

export const metadata: Metadata = { title: "Categories" };

export default async function AdminCategoriesPage() {
  const items = await listAdminCategories();
  return (
    <>
      <PageHeader
        title="Categories"
        description="Group paintings, such as Radha Krishna or Peacock. Switched-off categories are hidden from the shop."
      />
      <CategoriesManager items={items} cloudinaryConfigured={isCloudinaryConfigured()} />
    </>
  );
}
