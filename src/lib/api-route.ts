import { handleRoute } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { assertSameOrigin } from "@/lib/security";
import { requireUser, type SessionUser } from "@/lib/session";

// Wrappers for non-admin API handlers (the admin equivalent is `adminRoute`). Both give standard
// error responses via `handleRoute`, and both apply the same-origin (CSRF) check to every method
// that changes state, so a handler cannot forget it.

type NextContext<P> = { params: Promise<P> };
type Params = Record<string, string>;

export interface PublicRouteContext<P extends Params> {
  request: Request;
  params: P;
  searchParams: URLSearchParams;
}

export interface UserRouteContext<P extends Params> extends PublicRouteContext<P> {
  user: SessionUser;
}

function isSafeMethod(method: string): boolean {
  return method === "GET" || method === "HEAD";
}

export function publicRoute<P extends Params = Record<string, never>>(
  handler: (context: PublicRouteContext<P>) => Promise<Response> | Response,
) {
  return handleRoute(async (request: Request, context: NextContext<P>) => {
    if (!isSafeMethod(request.method)) {
      assertSameOrigin(request, getEnv().NEXT_PUBLIC_SITE_URL);
    }
    return handler({
      request,
      params: await context.params,
      searchParams: new URL(request.url).searchParams,
    });
  });
}

/** Requires a signed-in user (401 otherwise). Handlers must scope every query to `user.id`. */
export function userRoute<P extends Params = Record<string, never>>(
  handler: (context: UserRouteContext<P>) => Promise<Response> | Response,
) {
  return handleRoute(async (request: Request, context: NextContext<P>) => {
    const user = await requireUser();
    if (!isSafeMethod(request.method)) {
      assertSameOrigin(request, getEnv().NEXT_PUBLIC_SITE_URL);
    }
    return handler({
      request,
      user,
      params: await context.params,
      searchParams: new URL(request.url).searchParams,
    });
  });
}
