import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BlogList } from "@/components/admin/blog-list";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Blog" };

export default function AdminBlogPage() {
  return (
    <>
      <PageHeader
        title="Blog"
        description="Stories, mela photos, videos and newspaper features. They show on the Blog page of the website."
        actions={
          <Link href="/admin/blog/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden />
            Add post
          </Link>
        }
      />
      <Suspense>
        <BlogList />
      </Suspense>
    </>
  );
}
