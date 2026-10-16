import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { PaintingForm } from "@/components/admin/painting-form";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { AppError } from "@/lib/errors";
import { listAdminCategories } from "@/services/categories";
import { getAdminPainting, type AdminPainting } from "@/services/paintings";
import { readAllSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Edit painting" };

export default async function EditPaintingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let painting: AdminPainting;
  try {
    painting = await getAdminPainting(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const [categories, settings] = await Promise.all([listAdminCategories(), readAllSettings()]);

  return (
    <>
      <PageHeader title="Edit painting" description={painting.titleEn} />
      <PaintingForm
        key={painting.id}
        painting={painting}
        categories={categories}
        cloudinaryConfigured={isCloudinaryConfigured()}
        defaultDispatchDays={settings["painting.defaultDispatchDays"]}
      />
    </>
  );
}
