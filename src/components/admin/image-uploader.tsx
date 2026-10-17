"use client";

import { ImagePlus, Loader2, Star, Trash2, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { discardUpload, IMAGE_ACCEPT, uploadImage } from "@/components/admin/cloudinary-upload";
import { SortableList } from "@/components/admin/sortable-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface ImageDraft {
  url: string;
  publicId: string | null;
  alt: string;
}

interface ImageUploaderProps {
  value: ImageDraft[];
  onChange: (images: ImageDraft[]) => void;
  /** True when CLOUDINARY_* is configured on the server. */
  cloudinaryConfigured: boolean;
  max: number;
  /** Used as alt text until the owner writes one. */
  fallbackAlt: string;
  error?: string | undefined;
  help?: string;
}

const URL_PATTERN = /^https:\/\/\S+$/i;
const PATH_PATTERN = /^\/[\w\-./]+$/;

/** Several images: upload (or paste a link), drag or arrow to reorder, first = cover, alt text. */
export function ImageUploader({
  value,
  onChange,
  cloudinaryConfigured,
  max,
  fallbackAlt,
  error,
  help,
}: ImageUploaderProps) {
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [pastedUrl, setPastedUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);

  const remaining = max - value.length;

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const chosen = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      toast.error(`Only ${remaining} more image${remaining === 1 ? "" : "s"} fit (max ${max}).`);
    }
    setUploading(chosen.length);
    const uploaded: ImageDraft[] = [];
    for (const file of chosen) {
      const result = await uploadImage(file);
      if (result.ok) uploaded.push({ url: result.url, publicId: result.publicId, alt: "" });
      else toast.error(result.message);
      setUploading((count) => Math.max(0, count - 1));
    }
    setUploading(0);
    if (uploaded.length > 0) onChange([...value, ...uploaded].slice(0, max));
    if (fileInput.current) fileInput.current.value = "";
  }

  function addUrl() {
    const url = pastedUrl.trim();
    if (!URL_PATTERN.test(url) && !PATH_PATTERN.test(url)) {
      setUrlError("Paste a full image link starting with https://");
      return;
    }
    if (value.some((image) => image.url === url)) {
      setUrlError("That image is already added.");
      return;
    }
    setUrlError(null);
    setPastedUrl("");
    onChange([...value, { url, publicId: null, alt: "" }]);
  }

  function update(index: number, patch: Partial<ImageDraft>) {
    onChange(value.map((image, i) => (i === index ? { ...image, ...patch } : image)));
  }

  function remove(index: number) {
    const image = value[index];
    onChange(value.filter((_, i) => i !== index));
    if (image) discardUpload(image.publicId, image.url);
  }

  function makeCover(index: number) {
    const image = value[index];
    if (!image) return;
    onChange([image, ...value.filter((_, i) => i !== index)]);
  }

  return (
    <div className="space-y-4" data-field="images">
      {cloudinaryConfigured ? (
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInput}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            className="sr-only"
            aria-label="Choose photos to upload"
            onChange={(event) => void onFiles(event.target.files)}
            disabled={remaining <= 0 || uploading > 0}
          />
          <Button
            type="button"
            variant="outline"
            disabled={remaining <= 0 || uploading > 0}
            onClick={() => fileInput.current?.click()}
          >
            {uploading > 0 ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <ImagePlus className="size-4" aria-hidden />
            )}
            {uploading > 0 ? `Uploading ${uploading}...` : "Add photos"}
          </Button>
          <p className="text-xs text-muted-foreground">
            JPG, PNG or WebP. Big phone photos are shrunk automatically. {value.length} of {max}{" "}
            added.
          </p>
        </div>
      ) : (
        <div role="note" className="flex gap-3 rounded-card border border-warning p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <div className="space-y-1">
            <p className="font-medium">Photo upload is not set up yet</p>
            <p className="text-muted-foreground">
              Paste an image link below for now. Uploading from the phone starts working once the
              Cloudinary keys are added to the server settings (.env).
            </p>
          </div>
        </div>
      )}

      {help ? <p className="text-sm text-muted-foreground">{help}</p> : null}

      <div className="space-y-1.5">
        <label htmlFor="image-url" className="text-sm font-medium">
          Or paste an image link
        </label>
        <div className="flex gap-2">
          <Input
            id="image-url"
            value={pastedUrl}
            onChange={(event) => setPastedUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addUrl();
              }
            }}
            placeholder="https://..."
            inputMode="url"
            aria-invalid={Boolean(urlError)}
            disabled={remaining <= 0}
          />
          <Button type="button" variant="secondary" onClick={addUrl} disabled={remaining <= 0}>
            Add
          </Button>
        </div>
        {urlError ? (
          <p role="alert" className="text-sm text-destructive">
            {urlError}
          </p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {value.length === 0 ? (
        <p className="rounded-card border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No photos yet. The first photo becomes the cover.
        </p>
      ) : (
        <SortableList
          label="Photos"
          items={value}
          getId={(image) => image.url}
          onReorder={onChange}
          renderItem={(image, index) => (
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of any host */}
              <img
                src={image.url}
                alt={image.alt || `${fallbackAlt} ${index + 1}`}
                className="size-20 shrink-0 rounded-media border border-border object-cover"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <Input
                  value={image.alt}
                  onChange={(event) => update(index, { alt: event.target.value })}
                  placeholder={`Describe the photo, e.g. "${fallbackAlt || "Painting"}, close-up"`}
                  aria-label={`Description of photo ${index + 1}`}
                  maxLength={200}
                />
                <div className="flex flex-wrap items-center gap-2">
                  {index === 0 ? (
                    <span className="inline-flex h-9 items-center gap-1 rounded-btn bg-primary px-3 text-xs font-medium text-primary-foreground">
                      <Star className="size-4" aria-hidden />
                      Cover
                    </span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => makeCover(index)}
                    >
                      <Star className="size-4" aria-hidden />
                      Make cover
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="ghost" onClick={() => remove(index)}>
                    <Trash2 className="size-4" aria-hidden />
                    Remove
                  </Button>
                </div>
              </div>
            </div>
          )}
        />
      )}
    </div>
  );
}
