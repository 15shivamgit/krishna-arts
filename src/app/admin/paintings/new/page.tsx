import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { PaintingForm } from "@/components/admin/painting-form";
import { buttonVariants } from "@/components/ui/button";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { listAdminCategories } from "@/services/categories";
import { readAllSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Add painting" };

export default async function NewPaintingPage() {
  const [categories, settings] = await Promise.all([listAdminCategories(), readAllSettings()]);

  return (
    <>
      <PageHeader title="Add painting" description="Fill in the details, add photos and save." />
      {categories.length === 0 ? (
        <div className="rounded-card border border-dashed border-border bg-surface p-8 text-center">
          <p className="font-medium">Add a category first</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Every painting belongs to a category, such as Radha Krishna or Peacock.
          </p>
          <Link href="/admin/categories" className={buttonVariants({ className: "mt-4" })}>
            Go to categories
          </Link>
        </div>
      ) : (
        <PaintingForm
          painting={null}
          categories={categories}
          cloudinaryConfigured={isCloudinaryConfigured()}
          defaultDispatchDays={settings["painting.defaultDispatchDays"]}
        />
      )}
    </>
  );
}
