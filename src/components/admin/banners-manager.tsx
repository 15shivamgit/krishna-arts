"use client";

import { ContentManager } from "@/components/admin/content-manager";
import { toIndiaDateTimeInput } from "@/components/admin/form-utils";
import { Field, fieldAria } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { StatusBadge } from "@/components/admin/status-badge";
import { Input } from "@/components/ui/input";
import { bannerInputSchema, MAX_ACTIVE_BANNERS } from "@/lib/validations/content";
import type { AdminBanner } from "@/services/banners";

interface BannerForm {
  imageUrl: string;
  mobileImageUrl: string;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  ctaLabelEn: string;
  ctaLabelHi: string;
  ctaHref: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
}

const BLANK: BannerForm = {
  imageUrl: "",
  mobileImageUrl: "",
  titleEn: "",
  titleHi: "",
  subtitleEn: "",
  subtitleHi: "",
  ctaLabelEn: "",
  ctaLabelHi: "",
  ctaHref: "/shop",
  isActive: true,
  startsAt: "",
  endsAt: "",
};

function scheduleStatus(banner: AdminBanner): "active" | "inactive" | "scheduled" | "expired" {
  if (!banner.isActive) return "inactive";
  const now = Date.now();
  if (banner.startsAt && new Date(banner.startsAt).getTime() > now) return "scheduled";
  if (banner.endsAt && new Date(banner.endsAt).getTime() < now) return "expired";
  return "active";
}

export function BannersManager({
  items,
  cloudinaryConfigured,
}: {
  items: AdminBanner[];
  cloudinaryConfigured: boolean;
}) {
  return (
    <ContentManager<AdminBanner, BannerForm>
      endpoint="/api/admin/banners"
      noun="banner"
      items={items}
      isEnabled={(item) => item.isActive}
      enabledLabel="Active"
      itemName={(item) => item.titleEn ?? "Banner without text"}
      empty="No banners yet. Add a big photo for the top of the home page."
      viewHref="/"
      note={`Up to ${MAX_ACTIVE_BANNERS} banners can be active at once; they slide one after another.`}
      schema={bannerInputSchema}
      blank={BLANK}
      toForm={(item) => ({
        imageUrl: item.imageUrl,
        mobileImageUrl: item.mobileImageUrl ?? "",
        titleEn: item.titleEn ?? "",
        titleHi: item.titleHi ?? "",
        subtitleEn: item.subtitleEn ?? "",
        subtitleHi: item.subtitleHi ?? "",
        ctaLabelEn: item.ctaLabelEn ?? "",
        ctaLabelHi: item.ctaLabelHi ?? "",
        ctaHref: item.ctaHref ?? "",
        isActive: item.isActive,
        startsAt: toIndiaDateTimeInput(item.startsAt),
        endsAt: toIndiaDateTimeInput(item.endsAt),
      })}
      toPayload={(form) => form}
      summary={(item) => (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of any host */}
          <img
            src={item.imageUrl}
            alt=""
            className="aspect-[16/7] w-28 shrink-0 rounded-media border border-border object-cover"
          />
          <div className="min-w-0 space-y-1">
            <p className="truncate font-medium">
              {item.titleEn ?? (
                <span className="text-muted-foreground">Picture only (no text)</span>
              )}
            </p>
            {item.subtitleEn ? (
              <p className="truncate text-xs text-muted-foreground">{item.subtitleEn}</p>
            ) : null}
            <StatusBadge status={scheduleStatus(item)} />
          </div>
        </div>
      )}
      fields={({ form, set, errors }) => {
        const text = (key: keyof BannerForm, label: string, max: number, hint?: string) => (
          <Field name={key} label={label} error={errors[key]} hint={hint}>
            <Input
              {...fieldAria(key, errors[key], hint)}
              value={form[key] as string}
              onChange={(event) => set(key, event.target.value as never)}
              maxLength={max}
              lang={key.endsWith("Hi") ? "hi" : undefined}
            />
          </Field>
        );
        return (
          <>
            <Field
              name="imageUrl"
              label="Photo (computer and tablet)"
              error={errors.imageUrl}
              hint="Wide photo, about 2400 × 1050 px."
            >
              <ImageField
                id="imageUrl"
                value={form.imageUrl}
                onChange={(value) => set("imageUrl", value)}
                cloudinaryConfigured={cloudinaryConfigured}
                invalid={Boolean(errors.imageUrl)}
                preview="wide"
              />
            </Field>
            <Field
              name="mobileImageUrl"
              label="Photo for phones (optional)"
              error={errors.mobileImageUrl}
              hint="Taller photo, about 1080 × 1350 px. The wide photo is used when empty."
            >
              <ImageField
                id="mobileImageUrl"
                value={form.mobileImageUrl}
                onChange={(value) => set("mobileImageUrl", value)}
                cloudinaryConfigured={cloudinaryConfigured}
                invalid={Boolean(errors.mobileImageUrl)}
              />
            </Field>
            {text(
              "titleEn",
              "Title (English)",
              120,
              "Optional. Leave all texts empty for a picture-only banner.",
            )}
            {text("titleHi", "Title (Hindi)", 120, "Optional.")}
            {text("subtitleEn", "Subtitle (English)", 200, "Optional.")}
            {text("subtitleHi", "Subtitle (Hindi)", 200, "Optional.")}
            <div className="grid gap-4 sm:grid-cols-2">
              {text("ctaLabelEn", "Button text (English)", 40, 'e.g. "Shop now". Optional.')}
              {text("ctaLabelHi", "Button text (Hindi)", 40, "Optional.")}
            </div>
            {text(
              "ctaHref",
              "Button goes to",
              300,
              "A site page like /shop, or a full https:// link.",
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="startsAt" label="Show from (optional)" error={errors.startsAt}>
                <Input
                  {...fieldAria("startsAt", errors.startsAt)}
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => set("startsAt", event.target.value)}
                />
              </Field>
              <Field name="endsAt" label="Show until (optional)" error={errors.endsAt}>
                <Input
                  {...fieldAria("endsAt", errors.endsAt)}
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(event) => set("endsAt", event.target.value)}
                />
              </Field>
            </div>
            {errors.isActive ? (
              <p role="alert" className="text-sm text-destructive">
                {errors.isActive}
              </p>
            ) : null}
          </>
        );
      }}
    />
  );
}
