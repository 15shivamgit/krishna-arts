import type { z } from "zod";
import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { readJson } from "@/lib/request";
import {
  revalidateBanners,
  revalidateCategories,
  revalidateMedia,
  revalidateTestimonials,
} from "@/lib/cache";
import { reorderSchema } from "@/lib/validations/admin";
import {
  bannerInputSchema,
  categoryInputSchema,
  mediaInputSchema,
  publishToggleSchema,
  testimonialInputSchema,
} from "@/lib/validations/content";
import { couponInputSchema } from "@/lib/validations/coupon";
import * as banners from "@/services/banners";
import * as categories from "@/services/categories";
import * as coupons from "@/services/coupons";
import * as media from "@/services/media";
import * as testimonials from "@/services/testimonials";

// Categories, banners, media and testimonials have the same admin API (08-api.md):
//   GET, POST /<area>; PATCH, DELETE /<area>/[id]; POST /<area>/reorder
// PATCH takes the full form, or { enabled } to switch active/published from the list.
// Every mutation revalidates the area's cache tags.

interface ContentService<S extends z.ZodType> {
  schema: S;
  list: () => Promise<unknown[]>;
  create: (input: z.output<S>) => Promise<{ id: string }>;
  update: (id: string, input: z.output<S>) => Promise<{ id: string }>;
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Areas without an order on the website (coupons) leave it out and get no reorder route. */
  reorder?: (ids: string[]) => Promise<void>;
  revalidate: () => void;
}

export function contentRoutes<S extends z.ZodType>(service: ContentService<S>) {
  const collection = {
    GET: adminRoute(async () => ok(await service.list())),
    POST: adminRoute(async ({ request }) => {
      const input = service.schema.parse(await readJson(request, 20_000));
      const created = await service.create(input);
      service.revalidate();
      return ok(created, undefined, { status: 201 });
    }),
  };

  const item = {
    PATCH: adminRoute<{ id: string }>(async ({ request, params }) => {
      const body = await readJson(request, 20_000);
      const toggle = publishToggleSchema.safeParse(body);
      if (toggle.success) {
        await service.setEnabled(params.id, toggle.data.enabled);
      } else {
        await service.update(params.id, service.schema.parse(body));
      }
      service.revalidate();
      return ok({ id: params.id });
    }),
    DELETE: adminRoute<{ id: string }>(async ({ params }) => {
      await service.remove(params.id);
      service.revalidate();
      return ok({ deleted: true });
    }),
  };

  const reorder = {
    POST: adminRoute(async ({ request }) => {
      const { ids } = reorderSchema.parse(await readJson(request, 20_000));
      if (!service.reorder) throw new AppError("NOT_FOUND", "This list has no order.");
      await service.reorder(ids);
      service.revalidate();
      return ok({ ids });
    }),
  };

  return { collection, item, reorder };
}

export const categoryRoutes = contentRoutes({
  schema: categoryInputSchema,
  list: categories.listAdminCategories,
  create: categories.createCategory,
  update: categories.updateCategory,
  setEnabled: categories.setCategoryActive,
  remove: categories.deleteCategory,
  reorder: categories.reorderCategories,
  revalidate: revalidateCategories,
});

export const bannerRoutes = contentRoutes({
  schema: bannerInputSchema,
  list: banners.listAdminBanners,
  create: banners.createBanner,
  update: banners.updateBanner,
  setEnabled: banners.setBannerActive,
  remove: banners.deleteBanner,
  reorder: banners.reorderBanners,
  revalidate: revalidateBanners,
});

export const mediaRoutes = contentRoutes({
  schema: mediaInputSchema,
  list: media.listAdminMedia,
  create: media.createMediaItem,
  update: media.updateMediaItem,
  setEnabled: media.setMediaPublished,
  remove: media.deleteMediaItem,
  reorder: media.reorderMedia,
  revalidate: revalidateMedia,
});

export const testimonialRoutes = contentRoutes({
  schema: testimonialInputSchema,
  list: testimonials.listAdminTestimonials,
  create: testimonials.createTestimonial,
  update: testimonials.updateTestimonial,
  setEnabled: testimonials.setTestimonialPublished,
  remove: testimonials.deleteTestimonial,
  reorder: testimonials.reorderTestimonials,
  revalidate: revalidateTestimonials,
});

// Coupons have no order on the website and nothing cached: checkout reads them from the
// database each time (services/checkout.ts).
export const couponRoutes = contentRoutes({
  schema: couponInputSchema,
  list: coupons.listAdminCoupons,
  create: coupons.createCoupon,
  update: coupons.updateCoupon,
  setEnabled: coupons.setCouponActive,
  remove: coupons.deleteCoupon,
  revalidate: () => undefined,
});
