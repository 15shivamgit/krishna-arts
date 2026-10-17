"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useViewer } from "@/components/account/viewer-provider";
import { cn } from "@/lib/utils";

/** Heart that saves a painting (from Kratavo): round overlay on cards, labelled on the painting page. */
export function WishlistButton({
  paintingId,
  title,
  variant = "icon",
  className,
}: {
  paintingId: string;
  title: string;
  variant?: "icon" | "labelled";
  className?: string;
}) {
  const t = useTranslations("wishlist");
  const { has, toggle } = useViewer();
  const [busy, setBusy] = useState(false);
  const active = has(paintingId);

  async function onClick() {
    if (busy) return;
    setBusy(true);
    try {
      await toggle(paintingId);
    } finally {
      setBusy(false);
    }
  }

  const heart = (
    <Heart
      // Re-mounting on change replays the small "pop" when saved.
      key={String(active)}
      className={cn(
        "size-5",
        active ? "animate-cart-bounce fill-secondary text-secondary" : "text-foreground",
      )}
      strokeWidth={1.6}
      aria-hidden
    />
  );
  const label = active ? t("remove", { title }) : t("save", { title });

  if (variant === "labelled") {
    return (
      <button
        type="button"
        onClick={() => void onClick()}
        aria-pressed={active}
        aria-label={label}
        className={cn(
          "inline-flex h-11 items-center justify-center gap-2 rounded-btn border border-border bg-surface px-4 text-sm font-medium transition-colors duration-micro hover:bg-surface-muted",
          className,
        )}
      >
        {heart}
        {active ? t("saved") : t("add")}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => void onClick()}
      aria-pressed={active}
      aria-label={label}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-full bg-surface/90 shadow-sm backdrop-blur transition-transform duration-micro hover:scale-105 active:scale-95",
        className,
      )}
    >
      {heart}
    </button>
  );
}
