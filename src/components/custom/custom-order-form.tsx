"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { IMAGE_ACCEPT, uploadImage } from "@/components/admin/cloudinary-upload";
import { useErrorText } from "@/components/forms/use-error-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { apiRequest } from "@/lib/client-api";
import { customRequestSchema, MAX_REFERENCE_IMAGES, todayInIndia } from "@/lib/validations/custom";

// The custom painting form (07-pages.md, Custom order). Anyone can fill it; sending needs an
// account, so the text (and any uploaded photos) is kept in this tab while the visitor logs in
// and comes back. Budgets are typed in rupees and sent as paise.

const DRAFT_KEY = "ka:custom-draft";

interface Draft {
  description: string;
  size: string;
  colors: string;
  budgetMin: string;
  budgetMax: string;
  neededBy: string;
  images: string[];
}

const EMPTY: Draft = {
  description: "",
  size: "",
  colors: "",
  budgetMin: "",
  budgetMax: "",
  neededBy: "",
  images: [],
};

type Field = Exclude<keyof Draft, "images"> | "images";

function readDraft(): Draft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    return {
      ...EMPTY,
      ...parsed,
      images: Array.isArray(parsed.images) ? parsed.images.slice(0, MAX_REFERENCE_IMAGES) : [],
    };
  } catch {
    return null;
  }
}

function writeDraft(draft: Draft | null): void {
  try {
    if (draft) window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Private mode or storage blocked: the form still works, only the draft is not kept.
  }
}

/** "15,000" -> 1500000 paise; "" -> null; anything else -> NaN (shown as an error). */
function rupeesToPaise(value: string): number | null {
  const clean = value.replace(/[,\s₹]/g, "");
  if (!clean) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  return Math.round(Number(clean) * 100);
}

export function CustomOrderForm() {
  const t = useTranslations("custom");
  const locale = useLocale();
  const { text, apiError } = useErrorText();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadsOff, setUploadsOff] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const restored = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = readDraft();
    if (saved) setDraft(saved);
    restored.current = true;
  }, []);

  useEffect(() => {
    if (restored.current && !sent) writeDraft(draft);
  }, [draft, sent]);

  function goToLogin(current: Draft) {
    writeDraft(current);
    const prefix = locale === "hi" ? "/hi" : "";
    window.location.assign(
      `${prefix}/login?callbackUrl=${encodeURIComponent(`${prefix}/custom-order`)}`,
    );
  }

  function set(field: Exclude<Field, "images">, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function addPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setAlert(null);
    const result = await uploadImage(file, "/api/uploads/custom-request/sign");
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
    if (result.ok) {
      setDraft((current) => ({
        ...current,
        images: [...current.images, result.url].slice(0, MAX_REFERENCE_IMAGES),
      }));
      setErrors((current) => ({ ...current, images: undefined }));
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      goToLogin(draft);
      return;
    }
    if (result.code === "SERVICE_UNAVAILABLE") {
      setUploadsOff(true);
      return;
    }
    setErrors((current) => ({ ...current, images: t("uploadFailed") }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setAlert(null);
    const payload = {
      description: draft.description,
      size: draft.size || null,
      colors: draft.colors || null,
      budgetMin: rupeesToPaise(draft.budgetMin),
      budgetMax: rupeesToPaise(draft.budgetMax),
      neededBy: draft.neededBy || null,
      images: draft.images,
    };
    const checked = customRequestSchema.safeParse(payload);
    if (!checked.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of checked.error.issues) {
        const field = issue.path[0] as Field;
        next[field] ??= issue.message;
      }
      setErrors(next);
      document.getElementById(`custom-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setSending(true);
    const result = await apiRequest<{ requestNumber: string }>(
      "/api/custom-requests",
      "POST",
      payload,
    );
    setSending(false);
    if (result.ok) {
      writeDraft(null);
      setSent(result.data.requestNumber);
      setDraft(EMPTY);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (result.error.code === "UNAUTHENTICATED") {
      goToLogin(draft);
      return;
    }
    if (result.error.fields) {
      setErrors(result.error.fields as Partial<Record<Field, string>>);
    }
    setAlert(apiError(result.error));
  }

  if (sent) {
    return (
      <div className="space-y-4" aria-live="polite">
        <FormAlert tone="success">{t("sentTitle", { number: sent })}</FormAlert>
        <p className="text-sm text-muted-foreground">{t("sentText")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/account/custom-requests/${sent}`} className={buttonVariants()}>
            {t("viewRequest")}
          </Link>
          <Button variant="outline" onClick={() => setSent(null)}>
            {t("another")}
          </Button>
        </div>
      </div>
    );
  }

  const field = (name: Exclude<Field, "images">, hint?: string) => ({
    id: `custom-${name}`,
    value: draft[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(name, event.target.value),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": describedBy(`custom-${name}`, errors[name], hint),
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      {alert ? <FormAlert tone="error">{alert}</FormAlert> : null}
      <FormField
        id="custom-description"
        label={t("description")}
        hint={t("descriptionHint")}
        error={text(errors.description)}
      >
        <Textarea {...field("description", "hint")} rows={5} maxLength={3000} />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="custom-size"
          label={t("size")}
          hint={t("sizeHint")}
          error={text(errors.size)}
        >
          <Input {...field("size", "hint")} maxLength={100} />
        </FormField>
        <FormField id="custom-colors" label={t("colors")} error={text(errors.colors)}>
          <Input {...field("colors")} maxLength={200} />
        </FormField>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">{t("budget")}</legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="custom-budgetMin" className="text-xs text-muted-foreground">
              {t("budgetMin")}
            </label>
            <Input {...field("budgetMin")} inputMode="numeric" placeholder="10000" />
          </div>
          <div className="space-y-1">
            <label htmlFor="custom-budgetMax" className="text-xs text-muted-foreground">
              {t("budgetMax")}
            </label>
            <Input {...field("budgetMax")} inputMode="numeric" placeholder="25000" />
          </div>
        </div>
        {errors.budgetMin || errors.budgetMax ? (
          <p role="alert" className="text-sm text-destructive">
            {text(errors.budgetMin ?? errors.budgetMax)}
          </p>
        ) : null}
      </fieldset>
      <FormField id="custom-neededBy" label={t("neededBy")} error={text(errors.neededBy)}>
        <Input
          {...field("neededBy")}
          type="date"
          min={todayInIndia(new Date(Date.now() + 86_400_000))}
          className="w-auto min-w-48"
        />
      </FormField>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("images")}</legend>
        <p id="custom-images-hint" className="text-xs text-muted-foreground">
          {t("imagesHint")}
        </p>
        <div className="flex flex-wrap gap-3">
          {draft.images.map((url, index) => (
            <div
              key={url}
              className="relative size-24 overflow-hidden rounded-media border border-border bg-surface-muted"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small preview of the customer's own upload */}
              <img
                src={url.replace(
                  "/image/upload/",
                  "/image/upload/c_fill,w_200,h_200,q_auto,f_auto/",
                )}
                alt={t("photo", { number: index + 1 })}
                className="size-full object-cover"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    images: current.images.filter((item) => item !== url),
                  }))
                }
                aria-label={t("removePhoto", { number: index + 1 })}
                className="absolute right-1 top-1 flex size-8 items-center justify-center rounded-full bg-background/90 shadow"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ))}
          {draft.images.length < MAX_REFERENCE_IMAGES && !uploadsOff ? (
            <label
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
                aria-describedby="custom-images-hint"
                onChange={(event) => void addPhoto(event.target.files?.[0])}
              />
            </label>
          ) : null}
        </div>
        {uploadsOff ? <p className="text-sm text-muted-foreground">{t("uploadsOff")}</p> : null}
        {errors.images ? (
          <p role="alert" className="text-sm text-destructive">
            {text(errors.images)}
          </p>
        ) : null}
      </fieldset>

      <p className="text-xs text-muted-foreground">{t("loginNote")}</p>
      <Button type="submit" size="lg" disabled={sending || uploading}>
        {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {sending ? t("sending") : t("send")}
      </Button>
    </form>
  );
}
