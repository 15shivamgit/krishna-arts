"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navigationKind } from "@/lib/navigation-click";

const SAFETY_MS = 10_000;

/**
 * A slim bar at the top of the window while a page navigation is in flight (every public and
 * admin page, via the root layout). It starts on a link click or back/forward, creeps toward 90
 * percent, and completes when the pathname changes. Only transform and opacity change; it is
 * decorative (aria-hidden) and each route's loading state carries the accessible message.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const [value, setValue] = useState(0);
  const [visible, setVisible] = useState(false);
  const trickle = useRef<number | undefined>(undefined);
  const hide = useRef<number | undefined>(undefined);
  const safety = useRef<number | undefined>(undefined);
  const mounted = useRef(false);

  function clearTimers() {
    window.clearInterval(trickle.current);
    window.clearTimeout(hide.current);
    window.clearTimeout(safety.current);
  }

  function finish() {
    clearTimers();
    setValue(1);
    hide.current = window.setTimeout(() => {
      setVisible(false);
      setValue(0);
    }, 260);
  }

  function start() {
    clearTimers();
    setVisible(true);
    setValue(0.08);
    trickle.current = window.setInterval(() => setValue((v) => v + (0.9 - v) * 0.12), 220);
    safety.current = window.setTimeout(finish, SAFETY_MS);
  }

  // A new pathname means the navigation completed.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- finish only touches refs and setters
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (!anchor) return;
      const kind = navigationKind(
        event,
        {
          href: anchor.href,
          target: anchor.target,
          hasDownload: anchor.hasAttribute("download"),
        },
        {
          origin: window.location.origin,
          pathname: window.location.pathname,
          search: window.location.search,
        },
      );
      if (kind === "none") return;
      start();
      // Same path (sorting, filters): no pathname change will come, so finish shortly.
      if (kind === "same-page") window.setTimeout(finish, 700);
    }
    const onPopState = () => start();

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers use refs and setters only
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div
        className="h-full origin-left bg-brand transition-[transform,opacity] duration-standard ease-smooth"
        style={{ transform: `scaleX(${value})`, opacity: visible ? 1 : 0 }}
      />
    </div>
  );
}
