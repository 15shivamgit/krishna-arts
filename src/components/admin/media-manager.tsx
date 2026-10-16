"use client";

import { PlayCircle } from "lucide-react";
import { ContentManager } from "@/components/admin/content-manager";
import { Field, fieldAria } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { StatusBadge } from "@/components/admin/status-badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { mediaInputSchema, MEDIA_TYPES } from "@/lib/validations/content";
import { youtubeId, youtubeThumbnail } from "@/lib/youtube";
import type { AdminMediaItem } from "@/services/media";

interface MediaForm {
  type: (typeof MEDIA_TYPES)[number];
  titleEn: string;
  titleHi: string;
  url: string;
  imageUrl: string;
  date: string;
  isPublished: boolean;
}

const TYPE_LABEL: Record<MediaForm["type"], string> = {
  NEWS: "News / TV",
  MELA: "Mela / exhibition",
  VISIT: "Special visit",
};

const BLANK: MediaForm = {
  type: "NEWS",
  titleEn: "",
  titleHi: "",
  url: "",
  imageUrl: "",
  date: "",
  isPublished: true,
};

function previewImage(item: { url: string | null; imageUrl: string | null }): string | null {
  if (item.imageUrl) return item.imageUrl;
  const id = youtubeId(item.url);
  return id ? youtubeThumbnail(id) : null;
}

export function MediaManager({
  items,
  cloudinaryConfigured,
}: {
  items: AdminMediaItem[];
  cloudinaryConfigured: boolean;
}) {
  return (
    <ContentManager<AdminMediaItem, MediaForm>
      endpoint="/api/admin/media"
      noun="media item"
      items={items}
      isEnabled={(item) => item.isPublished}
      enabledLabel="Published"
      itemName={(item) => item.titleEn}
      empty="Nothing here yet. Add a news story, a mela or a special visit."
      viewHref="/about"
      schema={mediaInputSchema}
      blank={BLANK}
      toForm={(item) => ({
        type: item.type,
        titleEn: item.titleEn,
        titleHi: item.titleHi ?? "",
        url: item.url ?? "",
        imageUrl: item.imageUrl ?? "",
        date: item.date ?? "",
        isPublished: item.isPublished,
      })}
      toPayload={(form) => form}
      summary={(item) => {
        const image = previewImage(item);
        return (
          <div className="flex items-center gap-3">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of any host
              <img
                src={image}
                alt=""
                className="aspect-video w-24 shrink-0 rounded-media border border-border object-cover"
              />
            ) : (
              <span className="aspect-video w-24 shrink-0 rounded-media border border-dashed border-border" />
            )}
            <div className="min-w-0 space-y-1">
              <p className="truncate font-medium">{item.titleEn}</p>
              <p className="text-xs text-muted-foreground">
                {TYPE_LABEL[item.type]}
                {item.date
                  ? ` · ${new Date(item.date).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}`
                  : ""}
                {youtubeId(item.url) ? " · YouTube" : ""}
              </p>
              {!item.isPublished ? <StatusBadge status="hidden" /> : null}
            </div>
          </div>
        );
      }}
      fields={({ form, set, errors }) => {
        const video = youtubeId(form.url);
        return (
          <>
            <Field name="type" label="Type" error={errors.type}>
              <Select
                {...fieldAria("type", errors.type)}
                value={form.type}
                onChange={(event) => set("type", event.target.value as MediaForm["type"])}
              >
                {MEDIA_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {TYPE_LABEL[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              name="titleEn"
              label="Title (English)"
              error={errors.titleEn}
              hint='e.g. "Featured on DD Bihar".'
            >
              <Input
                {...fieldAria("titleEn", errors.titleEn)}
                value={form.titleEn}
                onChange={(event) => set("titleEn", event.target.value)}
                maxLength={200}
              />
            </Field>
            <Field name="titleHi" label="Title (Hindi)" error={errors.titleHi} hint="Optional.">
              <Input
                {...fieldAria("titleHi", errors.titleHi)}
                value={form.titleHi}
                onChange={(event) => set("titleHi", event.target.value)}
                maxLength={200}
                lang="hi"
              />
            </Field>
            <Field
              name="url"
              label="Link (optional)"
              error={errors.url}
              hint="A news article or a YouTube video link."
            >
              <Input
                {...fieldAria("url", errors.url)}
                value={form.url}
                onChange={(event) => set("url", event.target.value)}
                inputMode="url"
                placeholder="https://youtu.be/..."
              />
            </Field>
            {video ? (
              <div className="space-y-1">
                <p className="flex items-center gap-1 text-sm font-medium">
                  <PlayCircle className="size-4 text-secondary" aria-hidden />
                  YouTube video found
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail */}
                <img
                  src={youtubeThumbnail(video)}
                  alt="Video thumbnail"
                  className="aspect-video w-full max-w-xs rounded-media border border-border object-cover"
                />
              </div>
            ) : null}
            <Field
              name="imageUrl"
              label={video ? "Photo (optional, the video thumbnail is used otherwise)" : "Photo"}
              error={errors.imageUrl}
            >
              <ImageField
                id="imageUrl"
                value={form.imageUrl}
                onChange={(value) => set("imageUrl", value)}
                cloudinaryConfigured={cloudinaryConfigured}
                invalid={Boolean(errors.imageUrl)}
              />
            </Field>
            <Field name="date" label="Date (optional)" error={errors.date}>
              <Input
                {...fieldAria("date", errors.date)}
                type="date"
                value={form.date}
                onChange={(event) => set("date", event.target.value)}
              />
            </Field>
          </>
        );
      }}
    />
  );
}
