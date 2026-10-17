import type { Metadata } from "next";
import { BlogForm } from "@/components/admin/blog-form";
import { PageHeader } from "@/components/admin/page-header";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

export const metadata: Metadata = { title: "Add blog post" };

export default function NewBlogPostPage() {
  return (
    <>
      <PageHeader
        title="Add blog post"
        description="Choose the type, write a title and a few lines, add photos and save."
      />
      <BlogForm post={null} cloudinaryConfigured={isCloudinaryConfigured()} />
    </>
  );
}
