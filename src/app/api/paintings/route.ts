import { ok } from "@/lib/api-response";
import { publicRoute } from "@/lib/api-route";
import { searchParamsToObject } from "@/lib/pagination";
import { shopQuerySchema } from "@/lib/validations/catalog";
import { getShopPage } from "@/services/catalog";

// GET /api/paintings?<shop filters>&cursor=&locale=en|hi — the Shop's "Load more" (cached reads).
export const GET = publicRoute(async ({ searchParams }) => {
  const { locale, ...rest } = searchParamsToObject(searchParams);
  const page = await getShopPage(shopQuerySchema.parse(rest), locale === "hi" ? "hi" : "en");
  return ok(page.items, page.meta, {
    headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" },
  });
});
