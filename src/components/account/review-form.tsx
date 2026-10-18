"use client";

import { ImagePlus, Loader2, Pencil, Star, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { IMAGE_ACCEPT, uploadImage } from "@/components/admin/cloudinary-upload";
import { useErrorText } from "@/components/forms/use-error-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { reviewInputSchema, REVIEW_MAX } from "@/lib/validations/review";
import type { MyReview } from "@/services/reviews";

// A buyer's review of a delivered painting (owner request 2026-10-18), under the painting on the
// order page: 1-5 stars, a few words and an optional photo. It shows on the website after the
// owners approve it; editing sends it back for approval.

type Field = "rating" | "body" | "photoUrl";

export function ReviewForm({
  orderItemId,
  title,
  review: initial,
}: {
  orderItemId: string;
  title: string;
  review: MyReview | null;
}) {
  const t = useTranslations("reviews");
  const { text, apiError } = useErrorText();
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [review, setReview] = useState(initial);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [body, setBody] = useState(initial?.body ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial?.photoUrl ?? null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadsOff, setUploadsOff] = useState(false);
  const [thanks, setThanks] = useState(false);

  async function addPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const result = await uploadImage(file, "/api/uploads/review/sign");
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
    if (result.ok) {
      setPhotoUrl(result.url);
      setErrors((current) => ({ ...current, photoUrl: undefined }));
    } else if (result.code === "SERVICE_UNAVAILABLE") {
      setUploadsOff(true);
    } else {
      setErrors((current) => ({ ...current, photoUrl: t("uploadFailed") }));
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setAlert(null);
    const payload = { orderItemId, rating, body, photoUrl };
    const checked = reviewInputSchema.safeParse(payload);
    if (!checked.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of checked.error.issues) next[issue.path[0] as Field] ??= issue.message;
      setErrors(next);
      document.getElementById(`${id}-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setSending(true);
    const result = await apiRequest<MyReview>("/api/reviews", "POST", payload);
    setSending(false);
    if (result.ok) {
      setReview(result.data);
      setOpen(false);
      setThanks(true);
      return;
    }
    if (result.error.fields) setErrors(result.error.fields as Partial<Record<Field, string>>);
    setAlert(apiError(result.error));
  }

  if (!open) {
    return (
      <div className="space-y-2 pt-1" aria-live="polite">
        {thanks ? <FormAlert tone="success">{t("thanks")}</FormAlert> : null}
        {review ? (
          <p className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="inline-flex text-brand"
              aria-label={t("stars", { count: review.rating })}
            >
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  className={cn("size-3.5", index < review.rating ? "fill-current" : "text-border")}
                  strokeWidth={1.5}
                  aria-hidden
                />
              ))}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-medium",
                review.status === "APPROVED"
                  ? "bg-success/10 text-success"
                  : review.status === "REJECTED"
                    ? "bg-surface-muted text-muted-foreground"
                    : "bg-highlight/30 text-foreground",
              )}
            >
              {t(`status.${review.status}`)}
            </span>
          </p>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setThanks(false);
            setOpen(true);
          }}
          aria-label={review ? t("editFor", { title }) : t("writeFor", { title })}
        >
          {review ? (
            <Pencil className="size-4" aria-hidden />
          ) : (
            <Star className="size-4" aria-hidden />
          )}
          {review ? t("edit") : t("write")}
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mt-2 space-y-4 rounded-card border border-border bg-surface-muted p-4"
      aria-label={t("formLabel", { title })}
    >
      {alert ? <FormAlert tone="error">{alert}</FormAlert> : null}
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">{t("rating")}</legend>
        <div
          id={`${id}-rating`}
          role="radiogroup"
          tabIndex={-1}
          aria-describedby={errors.rating ? `${id}-rating-error` : undefined}
          className="flex gap-1"
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name={`${id}-stars`}
                value={value}
                checked={rating === value}
                onChange={() => {
                  setRating(value);
                  setErrors((current) => ({ ...current, rating: undefined }));
                }}
                className="peer sr-only"
              />
              <span className="flex size-11 items-center justify-center rounded-btn peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <Star
                  className={cn(
                    "size-7 text-brand",
                    value <= rating ? "fill-current" : "text-border",
                  )}
                  strokeWidth={1.5}
                  aria-hidden
                />
              </span>
              <span className="sr-only">{t("stars", { count: value })}</span>
            </label>
          ))}
        </div>
        {errors.rating ? (
          <p id={`${id}-rating-error`} role="alert" className="text-sm text-destructive">
            {text(errors.rating)}
          </p>
        ) : null}
      </fieldset>

      <FormField id={`${id}-body`} label={t("body")} hint={t("bodyHint")} error={text(errors.body)}>
        <Textarea
          id={`${id}-body`}
          rows={4}
          maxLength={REVIEW_MAX}
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            if (errors.body) setErrors((current) => ({ ...current, body: undefined }));
          }}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={describedBy(`${id}-body`, errors.body, t("bodyHint"))}
        />
      </FormField>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("photo")}</legend>
        <p id={`${id}-photo-hint`} className="text-xs text-muted-foreground">
          {t("photoHint")}
        </p>
        <div className="flex flex-wrap gap-3">
          {photoUrl ? (
            <div className="relative size-24 overflow-hidden rounded-media border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail */}
              <img
                src={photoUrl.replace(
                  "/image/upload/",
                  "/image/upload/c_fill,w_200,h_200,q_auto,f_auto/",
                )}
                alt={t("photoAlt")}
                className="size-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotoUrl(null)}
                aria-label={t("removePhoto")}
                className="absolute right-1 top-1 flex size-8 items-center justify-center rounded-full bg-background/90 shadow"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ) : !uploadsOff ? (
            <label
              id={`${id}-photoUrl`}
              className={buttonVariants({
                variant: "outline",
                className:
                  "size-24 cursor-pointer flex-col gap-1 !whitespace-normal text-xs focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
              })}
            >
              {uploading ? (
                <Loader2 className="size-5 animate-spin" aria-hidden />
              ) : (
                <ImagePlus className="size-5" aria-hidden />
              )}
              {uploading ? t("uploading") : t("addPhoto")}
              <input
                ref={fileInput}
                type="file"
                accept={IMAGE_ACCEPT}
                className="sr-only"
                disabled={uploading}
                aria-describedby={`${id}-photo-hint`}
                onChange={(event) => void addPhoto(event.target.files?.[0])}
              />
            </label>
          ) : null}
        </div>
        {uploadsOff ? <p className="text-sm text-muted-foreground">{t("uploadsOff")}</p> : null}
        {errors.photoUrl ? (
          <p role="alert" className="text-sm text-destructive">
            {text(errors.photoUrl)}
          </p>
        ) : null}
      </fieldset>

      {review ? <p className="text-xs text-muted-foreground">{t("editNote")}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={sending || uploading}>
          {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {sending ? t("sending") : t("send")}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
