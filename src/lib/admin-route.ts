import { handleRoute } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { assertSameOrigin } from "@/lib/security";
import { requireAdmin, type SessionUser } from "@/lib/session";

// Every admin API handler is created through `adminRoute`, so the ADMIN check cannot be forgotten:
//   1. requireAdmin() runs first (401 anonymous, 403 customer; role re-read from the database)
//   2. mutating methods must pass the same-origin (CSRF) check
//   3. only then does the handler run, inside handleRoute (standard errors, no stack traces)
// tests/admin-endpoints.test.ts fails if any route under /api/admin skips this.

export interface AdminRouteContext<P extends Record<string, string>> {
  request: Request;
  admin: SessionUser;
  params: P;
  searchParams: URLSearchParams;
}

type NextContext<P> = { params: Promise<P> };

export function adminRoute<P extends Record<string, string> = Record<string, never>>(
  handler: (context: AdminRouteContext<P>) => Promise<Response> | Response,
) {
  return handleRoute(async (request: Request, context: NextContext<P>) => {
    const admin = await requireAdmin();
    if (request.method !== "GET" && request.method !== "HEAD") {
      assertSameOrigin(request, getEnv().NEXT_PUBLIC_SITE_URL);
    }
    const params = await context.params;
    return handler({
      request,
      admin,
      params,
      searchParams: new URL(request.url).searchParams,
    });
  });
}
