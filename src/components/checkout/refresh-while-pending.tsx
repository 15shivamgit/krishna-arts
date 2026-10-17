"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** Re-renders the success page every 4 seconds (for up to 2 minutes) until the payment is confirmed. */
export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    let rounds = 0;
    const timer = window.setInterval(() => {
      rounds += 1;
      if (rounds > 30) window.clearInterval(timer);
      else router.refresh();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}
