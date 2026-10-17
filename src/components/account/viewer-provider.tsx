"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { apiRequest } from "@/lib/client-api";
import type { Viewer } from "@/services/wishlist";

// Who is looking at the page, read in the browser after it loads (from Kratavo's wishlist and
// account link): the header shows their photo or initial and first name, and the hearts show
// their saved paintings. Pages stay static because nothing here is decided on the server.
// A guest who taps a heart goes to log in; the painting is saved when they come back.

const PENDING_KEY = "ka:pending-wishlist";
const PENDING_MAX_AGE_MS = 30 * 60 * 1000;
const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"];
/** Profile page tells the header to refresh after a new photo or name is saved. */
export const PROFILE_UPDATED_EVENT = "ka:profile-updated";

interface ViewerContextValue {
  /** null until the first check finishes; then the signed-in user or null for a guest. */
  user: Viewer["user"] | undefined;
  count: number;
  has: (paintingId: string) => boolean;
  toggle: (paintingId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const ViewerContext = createContext<ViewerContextValue | null>(null);

function readPending(): string | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: unknown; at?: unknown };
    return typeof parsed.id === "string" &&
      typeof parsed.at === "number" &&
      Date.now() - parsed.at < PENDING_MAX_AGE_MS
      ? parsed.id
      : null;
  } catch {
    return null;
  }
}

function writePending(id: string | null): void {
  try {
    if (id) window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ id, at: Date.now() }));
    else window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Storage blocked: the visitor can tap the heart again after logging in.
  }
}

export function ViewerProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("wishlist");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<Viewer["user"] | undefined>(undefined);
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState("");
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const userRef = useRef(user);
  userRef.current = user;
  const loading = useRef<Promise<void> | null>(null);
  const previousPath = useRef<string | null>(null);

  const apply = useCallback((next: ReadonlySet<string>) => {
    idsRef.current = next;
    setIds(next);
  }, []);

  const refresh = useCallback((): Promise<void> => {
    if (loading.current) return loading.current;
    const run = (async () => {
      const result = await apiRequest<Viewer>("/api/viewer", "GET");
      if (!result.ok) return;
      userRef.current = result.data.user;
      setUser(result.data.user);
      apply(new Set(result.data.wishlist));
      // Finish what the guest started before logging in.
      const pending = readPending();
      if (pending && result.data.user) {
        writePending(null);
        if (!idsRef.current.has(pending)) {
          const added = await apiRequest("/api/wishlist", "POST", { paintingId: pending });
          if (added.ok) {
            apply(new Set([...idsRef.current, pending]));
            setAnnouncement(t("announceSaved"));
          }
        }
      }
    })().finally(() => {
      loading.current = null;
    });
    loading.current = run;
    return run;
  }, [apply, t]);

  // First load; again after leaving a login/register page; and when the profile changes.
  useEffect(() => {
    const previous = previousPath.current;
    previousPath.current = pathname;
    if (previous === null || AUTH_PATHS.includes(previous)) void refresh();
  }, [pathname, refresh]);

  useEffect(() => {
    const onUpdate = () => void refresh();
    window.addEventListener(PROFILE_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, onUpdate);
  }, [refresh]);

  const toggle = useCallback(
    async (paintingId: string) => {
      if (userRef.current === undefined) await refresh();
      if (!userRef.current) {
        writePending(paintingId);
        const prefix = locale === "hi" ? "/hi" : "";
        const here = `${window.location.pathname}${window.location.search}`;
        window.location.assign(`${prefix}/login?callbackUrl=${encodeURIComponent(here)}`);
        return;
      }
      const before = idsRef.current;
      const saved = before.has(paintingId);
      const next = new Set(before);
      if (saved) next.delete(paintingId);
      else next.add(paintingId);
      apply(next);
      const result = saved
        ? await apiRequest(`/api/wishlist/${encodeURIComponent(paintingId)}`, "DELETE")
        : await apiRequest("/api/wishlist", "POST", { paintingId });
      if (!result.ok) {
        apply(before);
        setAnnouncement(result.error.code === "CONFLICT" ? result.error.message : t("failed"));
        return;
      }
      setAnnouncement(saved ? t("announceRemoved") : t("announceSaved"));
      // On the wishlist page the removed painting leaves the list.
      if (saved && pathname === "/account/wishlist") router.refresh();
    },
    [apply, locale, pathname, refresh, router, t],
  );

  const value = useMemo<ViewerContextValue>(
    () => ({ user, count: ids.size, has: (id) => ids.has(id), toggle, refresh }),
    [user, ids, toggle, refresh],
  );

  return (
    <ViewerContext.Provider value={value}>
      {children}
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </ViewerContext.Provider>
  );
}

export function useViewer(): ViewerContextValue {
  const context = useContext(ViewerContext);
  if (!context) throw new Error("useViewer must be used inside <ViewerProvider>");
  return context;
}
