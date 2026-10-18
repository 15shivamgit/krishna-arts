"use client";

import { useEffect } from "react";

/**
 * Downloads a lazily imported chunk once the page has fully loaded and the browser is idle, so
 * code needed only after a tap (drawers) stays out of the first load but is ready when tapped.
 */
export function useIdlePreload(load: () => Promise<unknown>) {
  useEffect(() => {
    let cancel = () => {};
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(() => void load(), { timeout: 5000 });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        // Safari has no requestIdleCallback.
        const id = window.setTimeout(() => void load(), 2000);
        cancel = () => window.clearTimeout(id);
      }
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      cancel();
    };
  }, [load]);
}
