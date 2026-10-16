"use client";

import { useLocale } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, type ApiErrorInfo } from "@/lib/client-api";
import type { CartView } from "@/services/cart";

// Cart state for the storefront. Pages never read cookies while rendering (they stay static);
// the cart loads in the browser after the page has painted, and every change returns the fresh
// cart from the server (prices and stock are never trusted from the browser).

type Result = { ok: true } | { ok: false; error: ApiErrorInfo };

interface CartApi {
  cart: CartView | null;
  /** Pieces that can be bought now (badge on the cart icon). */
  count: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Changes each time something is added, so the icon can bounce. */
  bump: number;
  add: (paintingId: string, options?: { openDrawer?: boolean }) => Promise<Result>;
  update: (itemId: string, quantity: number) => Promise<Result>;
  remove: (itemId: string) => Promise<Result>;
  refresh: () => Promise<void>;
}

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const [cart, setCart] = useState<CartView | null>(null);
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState(0);

  const refresh = useCallback(async () => {
    const result = await apiRequest<CartView>(`/api/cart?locale=${locale}`, "GET");
    if (result.ok) setCart(result.data);
  }, [locale]);

  useEffect(() => {
    // After the first paint and the largest picture, never competing with them.
    const timer = window.setTimeout(() => void refresh(), 1200);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const apply = useCallback(
    async (
      request: Promise<{ ok: true; data: CartView } | { ok: false; error: ApiErrorInfo }>,
    ): Promise<Result> => {
      const result = await request;
      if (!result.ok) return result;
      setCart(result.data);
      return { ok: true };
    },
    [],
  );

  const api = useMemo<CartApi>(
    () => ({
      cart,
      count: cart?.count ?? 0,
      open,
      setOpen,
      bump,
      refresh,
      add: async (paintingId, options) => {
        const result = await apply(
          apiRequest<CartView>(`/api/cart/items?locale=${locale}`, "POST", {
            paintingId,
            quantity: 1,
          }),
        );
        if (result.ok) {
          setBump((value) => value + 1);
          if (options?.openDrawer !== false) setOpen(true);
        }
        return result;
      },
      update: (itemId, quantity) =>
        apply(
          apiRequest<CartView>(`/api/cart/items/${itemId}?locale=${locale}`, "PATCH", { quantity }),
        ),
      remove: (itemId) =>
        apply(apiRequest<CartView>(`/api/cart/items/${itemId}?locale=${locale}`, "DELETE")),
    }),
    [cart, open, bump, refresh, apply, locale],
  );

  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside <CartProvider>");
  return context;
}
