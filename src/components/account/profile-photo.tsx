"use client";

import { Camera, Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { IMAGE_ACCEPT, uploadImage } from "@/components/admin/cloudinary-upload";
import { PROFILE_UPDATED_EVENT } from "@/components/account/viewer-provider";
import { FormAlert } from "@/components/ui/form-alert";
import { apiRequest } from "@/lib/client-api";

/** Profile photo shown in the header: upload (signed, our avatars folder), change or remove. */
export function ProfilePhoto({ name, initial }: { name: string; initial: string | null }) {
  const t = useTranslations("account");
  const [image, setImage] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function save(next: string | null) {
    const result = await apiRequest("/api/account/avatar", "PUT", { image: next });
    if (!result.ok) {
      setMessage({ tone: "error", text: t("photoFailed") });
      return;
    }
    setImage(next);
    setMessage({ tone: "success", text: next ? t("photoSaved") : t("photoRemoved") });
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const uploaded = await uploadImage(file, "/api/uploads/avatar/sign");
    if (input.current) input.current.value = "";
    if (uploaded.ok) await save(uploaded.url);
    else
      setMessage({
        tone: "error",
        text: uploaded.code === "SERVICE_UNAVAILABLE" ? t("photoOff") : t("photoFailed"),
      });
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    await save(null);
    setBusy(false);
  }

  return (
    <div className="mb-6 flex max-w-md flex-wrap items-center gap-4">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- the customer's own small photo
        <img
          src={image.replace(
            "/image/upload/",
            "/image/upload/c_fill,g_face,w_160,h_160,q_auto,f_auto/",
          )}
          alt={t("photo")}
          width={80}
          height={80}
          className="size-20 rounded-full border border-border object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="inline-flex size-20 items-center justify-center rounded-full bg-secondary font-heading text-3xl text-secondary-foreground"
        >
          {(name.trim().charAt(0) || "A").toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium">{t("photo")}</p>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-btn border border-border bg-surface px-3 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:bg-surface-muted">
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Camera className="size-4" aria-hidden />
            )}
            {busy ? t("photoUploading") : image ? t("photoChange") : t("photoAdd")}
            <input
              ref={input}
              type="file"
              accept={IMAGE_ACCEPT}
              className="sr-only"
              disabled={busy}
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>
          {image ? (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={busy}
              className="inline-flex h-10 items-center gap-2 rounded-btn px-3 text-sm font-medium text-destructive hover:bg-surface-muted"
            >
              <Trash2 className="size-4" aria-hidden />
              {t("photoRemove")}
            </button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">{t("photoHint")}</p>
      </div>
      {message ? (
        <div className="w-full" aria-live="polite">
          <FormAlert tone={message.tone}>{message.text}</FormAlert>
        </div>
      ) : null}
    </div>
  );
}
