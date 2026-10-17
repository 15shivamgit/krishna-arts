import type { Metadata } from "next";
import { TestimonialsManager } from "@/components/admin/testimonials-manager";
import { PageHeader } from "@/components/admin/page-header";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { listAdminTestimonials } from "@/services/testimonials";

export const metadata: Metadata = { title: "Testimonials" };

export default async function AdminTestimonialsPage() {
  const items = await listAdminTestimonials();
  return (
    <>
      <PageHeader
        title="Testimonials"
        description="Words from happy buyers, shown on the home page."
      />
      <TestimonialsManager items={items} cloudinaryConfigured={isCloudinaryConfigured()} />
    </>
  );
}
