"use client";

import Image from "next/image";
import { useState } from "react";
import {
  cloudinaryLoaderUrl,
  imageSource,
  PLACEHOLDER_IMAGE_URL,
  safeImageUrl,
} from "@/lib/storefront-image";
import { cn } from "@/lib/utils";

interface StoreImageProps {
  src: string | null | undefined;
  alt: string;
  /** `sizes` so a phone downloads a phone-sized file. */
  sizes: string;
  priority?: boolean;
  className?: string;
  fit?: "cover" | "contain";
}

/**
 * Fills its (relative, fixed aspect-ratio) parent, so images never shift the layout. Fades in
 * once loaded (200 ms); a priority image is never faded, so the largest paint is not delayed. A
 * broken link falls back to the placeholder instead of leaving a hole.
 */
export function StoreImage({
  src,
  alt,
  sizes,
  priority = false,
  className,
  fit = "cover",
}: StoreImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(priority);
  const url = failed ? PLACEHOLDER_IMAGE_URL : safeImageUrl(src);
  const source = imageSource(url);

  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      {...(priority ? { fetchPriority: "high" as const } : {})}
      {...(source === "cloudinary"
        ? {
            loader: ({ src: original, width }: { src: string; width: number }) =>
              cloudinaryLoaderUrl(original, width),
          }
        : source === "external"
          ? { unoptimized: true }
          : {})}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={cn(
        fit === "cover" ? "object-cover" : "object-contain",
        "transition-opacity duration-200 motion-reduce:transition-none",
        loaded ? "opacity-100" : "opacity-0",
        className,
      )}
    />
  );
}
