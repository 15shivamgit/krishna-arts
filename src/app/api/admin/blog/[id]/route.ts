import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateBlog } from "@/lib/cache";
import { readJson } from "@/lib/request";
import { blogInputSchema, blogToggleSchema } from "@/lib/validations/blog";
import { deleteBlogPost, getAdminBlogPost, toggleBlogPost, updateBlogPost } from "@/services/blog";

export const GET = adminRoute<{ id: string }>(async ({ params }) =>
  ok(await getAdminBlogPost(params.id)),
);

// Full form save, or a quick toggle from the list ({ isPublished } / { isFeatured }).
export const PATCH = adminRoute<{ id: string }>(async ({ request, params }) => {
  const body = await readJson(request, 100_000);
  const toggle = blogToggleSchema.safeParse(body);
  if (toggle.success) {
    const post = await toggleBlogPost(params.id, toggle.data);
    revalidateBlog([post.slug]);
    return ok(post);
  }
  const input = blogInputSchema.parse(body);
  const post = await updateBlogPost(params.id, input);
  revalidateBlog([post.slug, post.previousSlug]);
  return ok(await getAdminBlogPost(post.id));
});

export const DELETE = adminRoute<{ id: string }>(async ({ params }) => {
  const post = await deleteBlogPost(params.id);
  revalidateBlog([post.slug]);
  return ok({ deleted: true });
});
