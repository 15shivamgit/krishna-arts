import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogForm } from "@/components/admin/blog-form";
import { PageHeader } from "@/components/admin/page-header";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { AppError } from "@/lib/errors";
import { getAdminBlogPost, type AdminBlogPost } from "@/services/blog";

export const metadata: Metadata = { title: "Edit blog post" };

export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let post: AdminBlogPost;
  try {
    post = await getAdminBlogPost(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  return (
    <>
      <PageHeader title="Edit blog post" description={post.titleEn} />
      <BlogForm key={post.id} post={post} cloudinaryConfigured={isCloudinaryConfigured()} />
    </>
  );
}
