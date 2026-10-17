"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { StoreImage } from "@/components/storefront/store-image";
import { cn } from "@/lib/utils";

const HoverZoom = dynamic(
  () => import("@/components/storefront/image-zoom").then((m) => m.HoverZoom),
  { ssr: false },
);
const Lightbox = dynamic(
  () => import("@/components/storefront/image-zoom").then((m) => m.Lightbox),
  { ssr: false },
);

const MAIN_SIZES = "(min-width: 1024px) 50vw, 100vw";

/**
 * Swipeable gallery on CSS scroll snap with thumbnails (from Kratavo). The first picture is the
 * largest paint and loads eagerly; the rest are lazy. Hover zooms on desktop, tap opens full size.
 */
export function PaintingGallery({
  images,
  title,
  sold,
}: {
  images: { url: string; alt: string }[];
  title: string;
  sold?: string;
}) {
  const t = useTranslations("painting");
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [lightbox, setLightbox] = useState(false);

  function scrollToIndex(next: number) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
    setIndex(next);
  }

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = track.clientWidth;
        if (width > 0) setIndex(Math.round(track.scrollLeft / width));
      });
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const current = images[index] ?? images[0];

  return (
    <div className="space-y-3">
      <div
        className="relative overflow-hidden rounded-card border border-border bg-surface-muted"
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
      >
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          tabIndex={0}
          aria-label={t("images", { title, count: images.length })}
        >
          {images.map((image, imageIndex) => (
            <button
              key={`${image.url}-${imageIndex}`}
              type="button"
              onClick={() => setLightbox(true)}
              aria-label={t("enlarge", { number: imageIndex + 1, total: images.length })}
              className="relative aspect-[4/5] w-full shrink-0 cursor-zoom-in snap-center"
            >
              <StoreImage
                src={image.url}
                alt={image.alt}
                sizes={MAIN_SIZES}
                priority={imageIndex === 0}
                fit="contain"
              />
            </button>
          ))}
        </div>

        {hovering && current ? (
          <HoverZoom src={current.url} alt={current.alt} onClick={() => setLightbox(true)} />
        ) : null}
        {current && lightbox ? (
          <Lightbox
            src={current.url}
            alt={current.alt}
            open={lightbox}
            onOpenChange={setLightbox}
            closeLabel={t("closeImage")}
          />
        ) : null}

        {sold ? (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground shadow">
            {sold}
          </span>
        ) : null}
        {images.length > 1 ? (
          <p className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs tabular-nums md:hidden">
            {index + 1} / {images.length}
          </p>
        ) : null}
      </div>

      {images.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, imageIndex) => (
            <li key={`${image.url}-thumb-${imageIndex}`} className="shrink-0">
              <button
                type="button"
                onClick={() => scrollToIndex(imageIndex)}
                aria-label={t("showImage", { number: imageIndex + 1 })}
                aria-current={imageIndex === index ? "true" : undefined}
                className={cn(
                  "relative block size-16 overflow-hidden rounded-media border-2 bg-surface-muted md:size-20",
                  imageIndex === index ? "border-primary" : "border-transparent",
                )}
              >
                <StoreImage src={image.url} alt="" sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
