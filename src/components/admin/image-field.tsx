"use client";

import { Loader2, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { discardUpload, IMAGE_ACCEPT, uploadImage } from "@/components/admin/cloudinary-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface ImageFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  cloudinaryConfigured: boolean;
  invalid?: boolean;
  describedBy?: string | undefined;
  /** Preview shape: wide banners, square photos. */
  preview?: "wide" | "square";
}

/** One image: Upload button (when Cloudinary is set up) or a pasted link, with a preview. */
export function ImageField({
  id,
  value,
  onChange,
  cloudinaryConfigured,
  invalid,
  describedBy,
  preview = "square",
}: ImageFieldProps) {
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // Uploaded in this visit and not saved yet: removed from Cloudinary when replaced or cleared.
  const [freshUpload, setFreshUpload] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const result = await uploadImage(file);
    setBusy(false);
    if (fileInput.current) fileInput.current.value = "";
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    if (freshUpload) discardUpload(freshUpload);
    setFreshUpload(result.publicId);
    onChange(result.url);
  }

  function clear() {
    if (freshUpload) discardUpload(freshUpload);
    setFreshUpload(null);
    onChange("");
  }

  return (
    <div className="space-y-2" data-field={id}>
      <div className="flex gap-2">
        <Input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://..."
          inputMode="url"
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="min-w-0"
        />
        {cloudinaryConfigured ? (
          <>
            <input
              ref={fileInput}
              type="file"
              accept={IMAGE_ACCEPT}
              className="sr-only"
              tabIndex={-1}
              aria-label="Choose a photo to upload"
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Upload className="size-4" aria-hidden />
              )}
              Upload
            </Button>
          </>
        ) : null}
      </div>
      {!cloudinaryConfigured ? (
        <p className="text-xs text-muted-foreground">
          Photo upload is not set up yet: paste an image link.
        </p>
      ) : null}
      {value ? (
        <div className="flex items-end gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of any host */}
          <img
            src={value}
            alt="Preview"
            className={
              preview === "wide"
                ? "aspect-[16/7] w-full max-w-sm rounded-media border border-border object-cover"
                : "size-24 rounded-media border border-border object-cover"
            }
          />
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Trash2 className="size-4" aria-hidden />
            Remove
          </Button>
        </div>
      ) : null}
    </div>
  );
}
