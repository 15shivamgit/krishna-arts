"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { StoreImage } from "@/components/storefront/store-image";
import { zoomImageUrl } from "@/lib/storefront-image";

// Photo gallery inside a blog post: a tidy grid; a tap opens the photo large with previous /
// next (arrow keys too). Labels come from the page, so no extra messages reach the browser.

export function BlogGallery({
  images,
  labels,
}: {
  images: { url: string; alt: string }[];
  /** `open` has the placeholders {number} and {total}, e.g. "Enlarge photo {number} of {total}". */
  labels: { open: string; close: string; prev: string; next: string };
}) {
  const openLabel = (number: number, total: number) =>
    labels.open.replace("{number}", String(number)).replace("{total}", String(total));
  const [index, setIndex] = useState<number | null>(null);
  const total = images.length;
  const current = index === null ? null : images[index];
  const move = (step: number) =>
    setIndex((value) => (value === null ? null : (value + step + total) % total));

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
        {images.map((image, i) => (
          <li
            key={image.url}
            className={
              // A lone last photo in a 2-column row spans both columns on phones.
              total % 2 === 1 && i === total - 1 ? "col-span-2 md:col-span-1" : undefined
            }
          >
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={openLabel(i + 1, total)}
              className="group relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-media border border-border bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <StoreImage
                src={image.url}
                alt={image.alt}
                sizes="(min-width: 768px) 33vw, 50vw"
                className="transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none"
              />
            </button>
          </li>
        ))}
      </ul>

      <DialogPrimitive.Root
        open={current !== null}
        onOpenChange={(open) => !open && setIndex(null)}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            className="fixed inset-0 z-50 flex items-center justify-center p-3 outline-none md:p-12"
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") move(1);
              if (event.key === "ArrowLeft") move(-1);
            }}
          >
            {current ? (
              <>
                <DialogPrimitive.Title className="sr-only">{current.alt}</DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">
                  {openLabel((index ?? 0) + 1, total)}
                </DialogPrimitive.Description>
                {/* eslint-disable-next-line @next/next/no-img-element -- the large rendition, loaded on open */}
                <img
                  src={zoomImageUrl(current.url, 2000)}
                  alt={current.alt}
                  className="max-h-full max-w-full rounded-media object-contain"
                />
                <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm tabular-nums text-white">
                  {(index ?? 0) + 1} / {total}
                </p>
                {total > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => move(-1)}
                      aria-label={labels.prev}
                      className="absolute left-2 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-md md:left-6"
                    >
                      <ChevronLeft className="size-6" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(1)}
                      aria-label={labels.next}
                      className="absolute right-2 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-md md:right-6"
                    >
                      <ChevronRight className="size-6" aria-hidden />
                    </button>
                  </>
                ) : null}
                <DialogPrimitive.Close
                  aria-label={labels.close}
                  className="absolute right-3 top-3 inline-flex size-11 items-center justify-center rounded-full bg-surface text-foreground shadow-md"
                >
                  <X className="size-5" aria-hidden />
                </DialogPrimitive.Close>
              </>
            ) : null}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
