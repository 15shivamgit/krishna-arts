import { PlayCircle } from "lucide-react";
import { StoreImage } from "@/components/storefront/store-image";
import { youtubeId, youtubeThumbnail } from "@/lib/youtube";
import type { MediaEntry } from "@/services/catalog";

export function mediaImage(item: Pick<MediaEntry, "imageUrl" | "url">): string | null {
  if (item.imageUrl) return item.imageUrl;
  const id = youtubeId(item.url);
  return id ? youtubeThumbnail(id) : null;
}

export function mediaDate(date: string | null, locale: string): string | null {
  return date
    ? new Date(`${date}T12:00:00Z`).toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", {
        month: "long",
        year: "numeric",
      })
    : null;
}

/** News / mela / visit card: picture (or video thumbnail), title, date; opens the link if any. */
export function MediaCard({
  item,
  typeLabel,
  locale,
}: {
  item: MediaEntry;
  typeLabel: string;
  locale: string;
}) {
  const video = youtubeId(item.url);
  const body = (
    <>
      <div className="relative aspect-video overflow-hidden rounded-media border border-border bg-surface-muted">
        <StoreImage
          src={mediaImage(item)}
          alt=""
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        />
        {video ? (
          <span className="absolute inset-0 flex items-center justify-center bg-black/20">
            <PlayCircle className="size-12 text-white drop-shadow" strokeWidth={1.5} aria-hidden />
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-xs font-medium uppercase tracking-wide text-accent">{typeLabel}</p>
      <h3 className="font-sans text-base font-medium leading-snug">{item.title}</h3>
      {item.date ? (
        <p className="text-xs text-muted-foreground">{mediaDate(item.date, locale)}</p>
      ) : null}
    </>
  );
  return item.url ? (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="group block">
      {body}
    </a>
  ) : (
    <div>{body}</div>
  );
}
