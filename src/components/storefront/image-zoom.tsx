"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { zoomImageUrl } from "@/lib/storefront-image";

// Loaded with next/dynamic from the gallery, so the zoom code is only downloaded once a visitor
// hovers or taps the main picture (14-performance-and-motion.md). From Kratavo.

interface ImageZoomProps {
  src: string;
  alt: string;
}

/** Desktop hover: the picture is magnified under the pointer, so the foil detail shows. */
export function HoverZoom({ src, alt, onClick }: ImageZoomProps & { onClick: () => void }) {
  const [origin, setOrigin] = useState("50% 50%");

  function onMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }

  return (
    <div
      role="img"
      aria-label={alt}
      onMouseMove={onMove}
      onClick={onClick}
      className="absolute inset-0 hidden cursor-zoom-in bg-no-repeat md:block"
      style={{
        backgroundImage: `url("${zoomImageUrl(src)}")`,
        backgroundSize: "220%",
        backgroundPosition: origin,
      }}
    />
  );
}

/** Tap or click: the full picture in a dialog (focus trapped, Esc closes, pinch-zoom on phones). */
export function Lightbox({
  src,
  alt,
  open,
  onOpenChange,
  closeLabel,
}: ImageZoomProps & { open: boolean; onOpenChange: (open: boolean) => void; closeLabel: string }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/85 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed inset-2 z-50 flex items-center justify-center outline-none md:inset-10">
          <DialogPrimitive.Title className="sr-only">{alt}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{alt}</DialogPrimitive.Description>
          {/* eslint-disable-next-line @next/next/no-img-element -- the large rendition, loaded on open */}
          <img
            src={zoomImageUrl(src, 2000)}
            alt={alt}
            className="max-h-full max-w-full rounded-media object-contain"
          />
          <DialogPrimitive.Close
            aria-label={closeLabel}
            className="absolute right-0 top-0 inline-flex size-11 items-center justify-center rounded-full bg-surface text-foreground shadow-md"
          >
            <X className="size-5" aria-hidden />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
