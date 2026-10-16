"use client";

import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Web Share sheet on phones; elsewhere a small menu with WhatsApp and copy link (from Kratavo). */
export function ShareButton({
  title,
  labels,
}: {
  title: string;
  labels: { share: string; copyLink: string; copied: string; copyFailed: string };
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  async function onShare() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
      } catch {
        // Share sheet closed: nothing to report.
      }
      return;
    }
    setOpen((value) => !value);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus(labels.copied);
    } catch {
      setStatus(labels.copyFailed);
    }
    setOpen(false);
    window.setTimeout(() => setStatus(null), 2500);
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => void onShare()}
        aria-expanded={open}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-btn border border-border bg-surface px-4 text-sm font-medium transition-colors duration-micro hover:bg-surface-muted"
      >
        {status === labels.copied ? (
          <Check className="size-5 text-success" aria-hidden />
        ) : (
          <Share2 className="size-5" strokeWidth={1.5} aria-hidden />
        )}
        {labels.share}
      </button>
      <span role="status" className="sr-only">
        {status}
      </span>
      {open ? (
        <div className="absolute bottom-full left-0 z-20 mb-2 w-52 rounded-btn border border-border bg-surface p-1 shadow-md">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${title} ${typeof window === "undefined" ? "" : window.location.href}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex min-h-11 w-full items-center gap-2 rounded-btn px-3 text-left text-sm hover:bg-surface-muted"
          >
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp
          </a>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="flex min-h-11 w-full items-center gap-2 rounded-btn px-3 text-left text-sm hover:bg-surface-muted"
          >
            <Copy className="size-4" aria-hidden />
            {labels.copyLink}
          </button>
        </div>
      ) : null}
    </div>
  );
}
