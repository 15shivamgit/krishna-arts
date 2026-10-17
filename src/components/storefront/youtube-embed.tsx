"use client";

import { PlayCircle } from "lucide-react";
import { useState } from "react";
import { StoreImage } from "@/components/storefront/store-image";
import { youtubeEmbedUrl, youtubeThumbnail } from "@/lib/youtube";

/**
 * Click-to-load YouTube player (14-performance-and-motion.md): only a thumbnail until the visitor
 * presses play, so no YouTube script loads with the page. Uses youtube-nocookie.com (CSP frame-src).
 */
export function YouTubeEmbed({
  id,
  title,
  playLabel,
}: {
  id: string;
  title: string;
  playLabel: string;
}) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="relative aspect-video overflow-hidden rounded-media border border-border bg-black">
      {playing ? (
        <iframe
          src={`${youtubeEmbedUrl(id)}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 size-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={playLabel}
          className="group absolute inset-0"
        >
          <StoreImage src={youtubeThumbnail(id)} alt="" sizes="(min-width: 1024px) 33vw, 100vw" />
          <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/10">
            <PlayCircle className="size-14 text-white drop-shadow" strokeWidth={1.25} aria-hidden />
          </span>
        </button>
      )}
    </div>
  );
}
