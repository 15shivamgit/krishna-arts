import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { revalidateBlog } from "@/lib/cache";
import { searchParamsToObject } from "@/lib/pagination";
import { readJson } from "@/lib/request";
import { adminBlogQuerySchema, blogInputSchema } from "@/lib/validations/blog";
import { createBlogPost, listAdminBlogPosts } from "@/services/blog";

export const GET = adminRoute(async ({ searchParams }) => {
  const query = adminBlogQuerySchema.parse(searchParamsToObject(searchParams));
  const page = await listAdminBlogPosts(query);
  return ok(page.items, page.meta);
});

export const POST = adminRoute(async ({ request }) => {
  const input = blogInputSchema.parse(await readJson(request, 100_000));
  const post = await createBlogPost(input);
  revalidateBlog([post.slug]);
  return ok(post, undefined, { status: 201 });
});
