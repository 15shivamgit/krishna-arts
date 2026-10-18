import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { ReviewsManager } from "@/components/admin/reviews-manager";

export const metadata: Metadata = { title: "Reviews" };

export default function AdminReviewsPage() {
  return (
    <>
      <PageHeader
        title="Reviews"
        description="Reviews from buyers whose painting was delivered. A review shows on the painting page and the home page only after you approve it."
      />
      <ReviewsManager />
    </>
  );
}
