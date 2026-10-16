import { cookies } from "next/headers";
import { handleRoute, ok } from "@/lib/api-response";
import type { PublicRouteContext } from "@/lib/api-route";
import {
  CART_COOKIE,
  CART_COOKIE_MAX_AGE_SECONDS,
  generateCartToken,
  signCartToken,
  verifyCartCookie,
} from "@/lib/cart-token";
import { getEnv } from "@/lib/env";
import { assertSameOrigin } from "@/lib/security";
import { getCurrentUser, type SessionUser } from "@/lib/session";
import { mergeGuestCart, type CartOwner, type MergeResult } from "@/services/cart";

// Wrapper for cart routes (from Kratavo; 08-api.md, Cart): a signed-in user, or a guest
// identified by the signed `cart_token` cookie. It also does the merge-on-login, so a guest's
// items are in the account cart by the time any cart handler runs.

type Params = Record<string, string>;
type NextContext<P> = { params: Promise<P> };

export interface CartRouteContext<P extends Params> extends PublicRouteContext<P> {
  user: SessionUser | null;
  /** The existing cart identity, or null for a visitor who has never added anything. */
  owner: CartOwner | null;
  /** Set when this request folded a guest cart into the account cart. */
  merge: MergeResult | null;
  /** The identity to write under: creates the guest token and cookie when there is none. */
  ensureOwner: () => Promise<CartOwner>;
}

function cookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: CART_COOKIE_MAX_AGE_SECONDS,
  };
}

/** Cart responses are per visitor and must never be cached by a browser or proxy. */
export function cartOk<T>(data: T, init: { status?: number } = {}) {
  return ok(data, undefined, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store" },
  });
}

export function cartRoute<P extends Params = Record<string, never>>(
  handler: (context: CartRouteContext<P>) => Promise<Response> | Response,
) {
  return handleRoute(async (request: Request, context: NextContext<P>) => {
    const env = getEnv();
    if (request.method !== "GET" && request.method !== "HEAD") {
      assertSameOrigin(request, env.NEXT_PUBLIC_SITE_URL);
    }

    const secure = new URL(env.NEXT_PUBLIC_SITE_URL).protocol === "https:";
    const jar = await cookies();
    const user = await getCurrentUser();
    const rawCookie = jar.get(CART_COOKIE)?.value;
    let guestToken = verifyCartCookie(rawCookie, env.AUTH_SECRET);

    let merge: MergeResult | null = null;
    if (user) {
      if (guestToken) {
        try {
          merge = await mergeGuestCart(guestToken, user.id);
          jar.delete(CART_COOKIE);
          guestToken = null;
        } catch (error) {
          // Keep the cookie so the merge is tried again; the account cart still works meanwhile.
          console.error("[cart] merge on login failed", error);
        }
      } else if (rawCookie) {
        jar.delete(CART_COOKIE); // forged or mangled cookie
      }
    }

    let owner: CartOwner | null = user ? { userId: user.id } : guestToken ? { guestToken } : null;

    const ensureOwner = async (): Promise<CartOwner> => {
      if (owner?.userId !== undefined) return owner;
      const token = owner?.guestToken ?? generateCartToken();
      // Setting it again on every write slides the 30 day expiry along with Cart.updatedAt.
      jar.set(CART_COOKIE, signCartToken(token, env.AUTH_SECRET), cookieOptions(secure));
      owner = { guestToken: token };
      return owner;
    };

    return handler({
      request,
      params: await context.params,
      searchParams: new URL(request.url).searchParams,
      user,
      owner,
      merge,
      ensureOwner,
    });
  });
}
