import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { PaintingsList } from "@/components/admin/paintings-list";
import { buttonVariants } from "@/components/ui/button";
import { listAdminCategories } from "@/services/categories";

export const metadata: Metadata = { title: "Paintings" };

export default async function AdminPaintingsPage() {
  const categories = await listAdminCategories();
  return (
    <>
      <PageHeader
        title="Paintings"
        description="Add, edit, publish or hide paintings. Use the switches to publish or feature a painting quickly."
        actions={
          <Link href="/admin/paintings/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden />
            Add painting
          </Link>
        }
      />
      <Suspense>
        <PaintingsList
          categories={categories.map((category) => ({ id: category.id, nameEn: category.nameEn }))}
        />
      </Suspense>
    </>
  );
}
