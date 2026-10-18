"use client";

import { CheckCircle2, CircleAlert, FileBadge, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Field, fieldAria, fieldId } from "@/components/admin/field";
import {
  adminErrorMessage,
  focusFirstError,
  LIVE_MESSAGE,
  omit,
  serverFields,
  useUnsavedChangesWarning,
  type FieldErrors,
} from "@/components/admin/form-utils";
import { FaqEditor, type FaqDraft } from "@/components/admin/faq-editor";
import { ImageField } from "@/components/admin/image-field";
import { ImageUploader, type ImageDraft } from "@/components/admin/image-uploader";
import { MoneyInput, rupeesToPaise } from "@/components/admin/money-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import { paiseToInput } from "@/lib/money";
import { MAX_FAQ_ITEMS, OWNER_KEYS, type SettingKey } from "@/lib/settings-schema";
import type { AllSettings } from "@/services/settings";

// Admin > Settings (06-admin-module.md, module 11): every business value, in tabs that save on
// their own. Saving revalidates the `settings` tag, so the website changes on the next page load.

type Kind =
  | "text"
  | "textarea"
  | "email"
  | "phone"
  | "url"
  | "image"
  | "images"
  | "money"
  | "number"
  | "boolean"
  | "bilingual"
  | "bilingualLong"
  | "list"
  | "chips"
  | "faq"
  | "painting";

interface FieldDef {
  key: SettingKey;
  label: string;
  kind: Kind;
  hint?: string;
  /** Empty input is saved as null (optional values). */
  nullable?: boolean;
  /** Characters per value (for chips: per line). */
  max?: number;
  /** Chips: how many lines can be added (default 4). */
  maxItems?: number;
}

/** A published painting the "painting" kind can choose (Settings > Home and About). */
export interface PaintingChoice {
  slug: string;
  title: string;
}

interface TabDef {
  id: string;
  label: string;
  intro?: string;
  fields: FieldDef[];
  extra?: "certificate";
}

const TABS: TabDef[] = [
  {
    id: "brand",
    label: "Brand",
    fields: [
      { key: "site.name", label: "Shop name", kind: "text", max: 80 },
      { key: "site.tagline", label: "Tagline", kind: "bilingual", max: 120 },
      {
        key: "site.logoUrl",
        label: "Logo (header)",
        kind: "image",
        nullable: true,
        hint: "Square or round emblem works best.",
      },
      {
        key: "site.logoFullUrl",
        label: "Full logo (footer and sharing)",
        kind: "image",
        nullable: true,
      },
      {
        key: "site.faviconUrl",
        label: "Browser tab icon (optional)",
        kind: "image",
        nullable: true,
        hint: "Square PNG, at least 192 × 192 px. The logo is used when empty.",
      },
      {
        key: "header.announcement",
        label: "Announcement bar (top of every page)",
        kind: "bilingual",
        max: 140,
        hint: 'One short line, e.g. "Diwali orders: last dispatch on 25 October". Leave English empty to hide the bar.',
      },
      {
        key: "header.announcementHref",
        label: "Announcement link (optional)",
        kind: "url",
        nullable: true,
        hint: "Where a click on the bar goes: a page of this site like /shop, or a full https:// link.",
      },
    ],
  },
  {
    id: "contact",
    label: "Contact",
    intro: "Shown in the footer, on the Contact page and on the WhatsApp button.",
    fields: [
      {
        key: "site.whatsappNumber",
        label: "WhatsApp number",
        kind: "phone",
        nullable: true,
        hint: "With country code, e.g. +91 98765 43210. The green WhatsApp button appears once this is set.",
      },
      { key: "site.phone", label: "Phone number", kind: "phone", nullable: true },
      { key: "site.email", label: "Email", kind: "email", nullable: true },
      { key: "site.city", label: "City / place", kind: "text", nullable: true, max: 120 },
      {
        key: "site.supportHours",
        label: "Hours",
        kind: "text",
        nullable: true,
        max: 120,
        hint: 'e.g. "10 am to 7 pm, Monday to Saturday".',
      },
      { key: "social.instagram", label: "Instagram link", kind: "url", nullable: true },
      { key: "social.facebook", label: "Facebook link", kind: "url", nullable: true },
      { key: "social.youtube", label: "YouTube link", kind: "url", nullable: true },
      { key: "social.x", label: "X (Twitter) link", kind: "url", nullable: true },
      { key: "social.pinterest", label: "Pinterest link", kind: "url", nullable: true },
      { key: "social.linkedin", label: "LinkedIn link", kind: "url", nullable: true },
      { key: "social.threads", label: "Threads link", kind: "url", nullable: true },
    ],
  },
  {
    id: "shipping",
    label: "Shipping",
    intro: "One flat charge per order, by where it is delivered.",
    fields: [
      { key: "shipping.bihar", label: "Shipping inside Bihar (₹)", kind: "money" },
      { key: "shipping.restOfIndia", label: "Shipping to the rest of India (₹)", kind: "money" },
      { key: "shipping.international", label: "Shipping outside India (₹)", kind: "money" },
      {
        key: "shipping.internationalEnabled",
        label: "Accept orders from outside India",
        kind: "boolean",
      },
      {
        key: "shipping.countries",
        label: "Countries we ship to",
        kind: "list",
        hint: "2-letter codes separated by commas, e.g. US, GB, AE. Leave empty for every country.",
      },
      {
        key: "shipping.customsNote",
        label: "Customs note for international orders",
        kind: "bilingual",
        max: 300,
      },
      { key: "shipping.deliveryText", label: "Delivery time text", kind: "bilingual", max: 160 },
      {
        key: "painting.defaultDispatchDays",
        label: "Default dispatch days for new paintings",
        kind: "number",
      },
    ],
  },
  {
    id: "custom",
    label: "Custom orders",
    fields: [
      {
        key: "custom.defaultAdvancePercent",
        label: "Advance payment (%)",
        kind: "number",
        hint: "Filled in when you send a quote; you can change it per quote.",
      },
      {
        key: "custom.typicalDays",
        label: "Typical days to finish a custom painting",
        kind: "number",
      },
      {
        key: "custom.intro",
        label: "Intro text on the Custom order page",
        kind: "bilingualLong",
        max: 600,
      },
    ],
  },
  {
    id: "faq",
    label: "FAQ",
    intro:
      "Questions and answers shown above the footer on the home page (the first 6) and in full on the FAQ page. Use the arrows to change the order.",
    fields: [{ key: "faq.items", label: "Questions", kind: "faq" }],
  },
  {
    id: "legal",
    label: "Legal",
    intro:
      "Shown at the bottom of the website when filled. Indian e-commerce rules ask online shops to show their address, GSTIN (if registered) and a grievance officer.",
    fields: [
      {
        key: "legal.address",
        label: "Business address",
        kind: "textarea",
        nullable: true,
        max: 300,
      },
      {
        key: "legal.gstin",
        label: "GSTIN (if registered)",
        kind: "text",
        nullable: true,
        hint: "15 characters, e.g. 10ABCDE1234F1Z5.",
      },
      { key: "legal.grievanceName", label: "Grievance officer name", kind: "text", nullable: true },
      {
        key: "legal.grievanceEmail",
        label: "Grievance officer email",
        kind: "email",
        nullable: true,
      },
      {
        key: "legal.grievancePhone",
        label: "Grievance officer phone",
        kind: "text",
        nullable: true,
      },
    ],
  },
  {
    id: "blog",
    label: "Blog",
    intro: "Posts are added in Admin > Blog.",
    fields: [
      {
        key: "blog.showInMenu",
        label: "Show Blog in the website menu",
        kind: "boolean",
      },
      {
        key: "blog.intro",
        label: "Intro text on the Blog page",
        kind: "bilingualLong",
        max: 400,
      },
    ],
  },
  {
    id: "home",
    label: "Home and About",
    fields: [
      {
        key: "home.spotlightSlug",
        label: "Artist's pick (large painting on the home page)",
        kind: "painting",
        nullable: true,
        hint: "Automatic shows the first featured painting that is not sold. A sold painting is skipped.",
      },
      {
        key: "home.awards",
        label: "Awards and recognition (up to 6)",
        kind: "chips",
        max: 80,
        maxItems: 6,
        hint: 'Shown in the band on the home page, e.g. "Patna Saras Praman Patra, 2022".',
      },
      {
        key: "home.trustChips",
        label: "Promises in the same band (up to 4)",
        kind: "chips",
        max: 40,
        maxItems: 4,
      },
      { key: "home.artistsImageUrl", label: "Photo of the artists", kind: "image", nullable: true },
      {
        key: "home.artistsStory",
        label: "Short artists' story (home page)",
        kind: "bilingualLong",
        max: 1200,
      },
      {
        key: "about.story",
        label: "Our story (About page)",
        kind: "bilingualLong",
        max: 5000,
        hint: "A blank line starts a new paragraph.",
      },
      { key: "about.photos", label: "About page photos (up to 8)", kind: "images" },
    ],
  },
  {
    id: "certificate",
    label: "Certificate",
    intro: "Every delivered painting gets a certificate of authenticity (PDF).",
    fields: [
      {
        key: "certificate.artistNames",
        label: "Artist names on the certificate",
        kind: "text",
        max: 120,
      },
      {
        key: "certificate.signatureUrl",
        label: "Signature image",
        kind: "image",
        nullable: true,
        hint: "A photo of the signature on white paper, or a PNG with a clear background.",
      },
      { key: "certificate.footerText", label: "Footer text", kind: "textarea", max: 300 },
    ],
    extra: "certificate",
  },
  {
    id: "policies",
    label: "Policies",
    intro:
      "Shown on the Shipping, Returns, Privacy and Terms pages. Hindi is optional; English is shown when empty.",
    fields: [
      { key: "policy.shipping", label: "Shipping policy", kind: "bilingualLong", max: 8000 },
      { key: "policy.returns", label: "Returns and refunds", kind: "bilingualLong", max: 8000 },
      { key: "policy.privacy", label: "Privacy policy", kind: "bilingualLong", max: 8000 },
      { key: "policy.terms", label: "Terms", kind: "bilingualLong", max: 8000 },
    ],
  },
  {
    id: "notifications",
    label: "Notifications",
    fields: [
      {
        key: "notify.adminEmails",
        label: "Send alerts to these emails",
        kind: "list",
        hint: "New orders, custom requests and messages. Up to 5, separated by commas.",
      },
    ],
  },
  {
    id: "seo",
    label: "SEO",
    intro: "How the website looks on Google and when a link is shared on WhatsApp.",
    fields: [
      { key: "seo.defaultTitle", label: "Search title", kind: "bilingual", max: 70 },
      {
        key: "seo.defaultDescription",
        label: "Search description",
        kind: "bilingualLong",
        max: 160,
      },
      {
        key: "seo.ogImageUrl",
        label: "Sharing image",
        kind: "image",
        nullable: true,
        hint: "1200 × 630 px works best.",
      },
      {
        key: "analytics.gaId",
        label: "Google Analytics ID (optional)",
        kind: "text",
        nullable: true,
        hint: "Looks like G-XXXXXXXXXX.",
      },
    ],
  },
];

type UiValue =
  | string
  | boolean
  | { en: string; hi: string }
  | { en: string; hi: string }[]
  | ImageDraft[]
  | FaqDraft[];

function toUi(kind: Kind, value: unknown): UiValue {
  switch (kind) {
    case "boolean":
      return Boolean(value);
    case "money":
      return typeof value === "number" ? paiseToInput(value) : "";
    case "number":
      return typeof value === "number" ? String(value) : "";
    case "bilingual":
    case "bilingualLong":
      return (value as { en: string; hi: string }) ?? { en: "", hi: "" };
    case "list":
      return Array.isArray(value) ? value.join(", ") : "";
    case "chips":
      return Array.isArray(value) ? (value as { en: string; hi: string }[]) : [];
    case "faq":
      return Array.isArray(value) ? (value as FaqDraft[]) : [];
    case "images":
      return Array.isArray(value)
        ? (value as string[]).map((url) => ({ url, publicId: null, alt: "" }))
        : [];
    default:
      return typeof value === "string" ? value : "";
  }
}

function fromUi(field: FieldDef, ui: UiValue): unknown {
  switch (field.kind) {
    case "boolean":
      return ui;
    case "money":
      return rupeesToPaise(ui as string) ?? ui;
    case "number": {
      const text = (ui as string).trim();
      return text === "" ? null : Number(text);
    }
    case "list":
      return (ui as string)
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => (field.key === "shipping.countries" ? item.toUpperCase() : item));
    case "images":
      return (ui as ImageDraft[]).map((image) => image.url);
    case "bilingual":
    case "bilingualLong":
    case "chips":
    case "faq":
      return ui;
    default: {
      const text = (ui as string).trim();
      return field.nullable && text === "" ? null : text;
    }
  }
}

function initialValues(settings: AllSettings): Record<string, UiValue> {
  const values: Record<string, UiValue> = {};
  for (const tab of TABS) {
    for (const field of tab.fields) values[field.key] = toUi(field.kind, settings[field.key]);
  }
  return values;
}

export interface IntegrationStatus {
  name: string;
  configured: boolean;
  detail: string;
}

export function SettingsManager({
  settings,
  integrations,
  cloudinaryConfigured,
  paintingChoices,
}: {
  settings: AllSettings;
  integrations: IntegrationStatus[];
  cloudinaryConfigured: boolean;
  paintingChoices: readonly PaintingChoice[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState(() => initialValues(settings));
  const [saved, setSaved] = useState(() => initialValues(settings));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [tabError, setTabError] = useState<Record<string, string>>({});
  const [savingTab, setSavingTab] = useState<string | null>(null);

  const dirtyTabs = new Set(
    TABS.filter((tab) =>
      tab.fields.some(
        (field) => JSON.stringify(values[field.key]) !== JSON.stringify(saved[field.key]),
      ),
    ).map((tab) => tab.id),
  );
  useUnsavedChangesWarning(dirtyTabs.size > 0);

  function set(key: string, value: UiValue) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([name]) => !name.startsWith(key))),
    );
  }

  async function saveTab(tab: TabDef) {
    const payload = Object.fromEntries(
      tab.fields.map((field) => [field.key, fromUi(field, values[field.key]!)]),
    );
    setSavingTab(tab.id);
    const result = await apiRequest<AllSettings>("/api/admin/settings", "PUT", { values: payload });
    setSavingTab(null);
    if (!result.ok) {
      const fields = serverFields(result.error);
      setErrors((current) => ({ ...current, ...fields }));
      setTabError((current) => ({ ...current, [tab.id]: adminErrorMessage(result.error) }));
      focusFirstError(fields);
      return;
    }
    const fresh = initialValues(result.data);
    const tabKeys = new Set<string>(tab.fields.map((field) => field.key));
    // Only this tab is replaced; unsaved edits in other tabs stay as they are.
    setValues((current) =>
      Object.fromEntries(
        Object.entries(current).map(([key, value]) => [
          key,
          tabKeys.has(key) ? fresh[key]! : value,
        ]),
      ),
    );
    setSaved((current) =>
      Object.fromEntries(
        Object.entries(current).map(([key, value]) => [
          key,
          tabKeys.has(key) ? fresh[key]! : value,
        ]),
      ),
    );
    setTabError((current) => omit(current, tab.id));
    toast.success(LIVE_MESSAGE, { label: "View", href: "/" });
    router.refresh();
  }

  function renderField(field: FieldDef): ReactNode {
    const key = field.key;
    const value = values[key]!;
    const error = errors[key];
    const ownerEmpty =
      OWNER_KEYS.includes(key) &&
      (value === "" || (typeof value === "string" && value.startsWith("[Sample]")));
    const label = field.label;
    const badge = ownerEmpty ? (
      <Badge tone="warning" className="ml-2">
        Needs your value
      </Badge>
    ) : null;

    if (field.kind === "boolean") {
      return (
        <Checkbox
          key={key}
          label={label}
          checked={value as boolean}
          onChange={(event) => set(key, event.target.checked)}
        />
      );
    }

    if (field.kind === "bilingual" || field.kind === "bilingualLong") {
      const pair = value as { en: string; hi: string };
      const Control = field.kind === "bilingualLong" ? Textarea : Input;
      const rows = field.kind === "bilingualLong" ? ((field.max ?? 0) > 1500 ? 10 : 5) : undefined;
      return (
        <fieldset key={key} className="space-y-3" data-field={key}>
          <legend className="text-sm font-medium">{label}</legend>
          {field.hint ? <p className="text-xs text-muted-foreground">{field.hint}</p> : null}
          {(["en", "hi"] as const).map((language) => {
            const name = `${key}.${language}`;
            return (
              <Field
                key={language}
                name={name}
                label={language === "en" ? "English" : "Hindi"}
                error={errors[name]}
              >
                <Control
                  {...fieldAria(name, errors[name])}
                  value={pair[language]}
                  onChange={(event: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
                    set(key, { ...pair, [language]: event.target.value })
                  }
                  maxLength={field.max}
                  rows={rows}
                  lang={language === "hi" ? "hi" : undefined}
                />
              </Field>
            );
          })}
        </fieldset>
      );
    }

    if (field.kind === "chips") {
      const chips = value as { en: string; hi: string }[];
      return (
        <fieldset key={key} className="space-y-3" data-field={key}>
          <legend className="text-sm font-medium">{label}</legend>
          {chips.map((chip, index) => (
            <div
              key={index}
              className="grid gap-2 rounded-btn border border-border p-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              {(["en", "hi"] as const).map((language) => {
                const name = `${key}.${index}.${language}`;
                return (
                  <div key={language} data-field={name} className="space-y-1">
                    <Input
                      {...fieldAria(name, errors[name])}
                      aria-label={`Point ${index + 1}, ${language === "en" ? "English" : "Hindi"}`}
                      placeholder={language === "en" ? "English" : "Hindi"}
                      value={chip[language]}
                      maxLength={field.max ?? 40}
                      lang={language === "hi" ? "hi" : undefined}
                      onChange={(event) =>
                        set(
                          key,
                          chips.map((item, i) =>
                            i === index ? { ...item, [language]: event.target.value } : item,
                          ),
                        )
                      }
                    />
                    {errors[name] ? (
                      <p
                        id={`${fieldId(name)}-error`}
                        role="alert"
                        className="text-sm text-destructive"
                      >
                        {errors[name]}
                      </p>
                    ) : null}
                  </div>
                );
              })}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove point ${index + 1}`}
                onClick={() =>
                  set(
                    key,
                    chips.filter((_, i) => i !== index),
                  )
                }
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          ))}
          {chips.length < (field.maxItems ?? 4) ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set(key, [...chips, { en: "", hi: "" }])}
            >
              <Plus className="size-4" aria-hidden />
              Add line
            </Button>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </fieldset>
      );
    }

    if (field.kind === "painting") {
      const chosen = value as string;
      // A chosen painting that is no longer published still shows, so saving does not lose it.
      const missing = chosen !== "" && !paintingChoices.some((choice) => choice.slug === chosen);
      return (
        <div key={key} className="space-y-1">
          <Field name={key} label={label} error={error} hint={field.hint}>
            <Select
              {...fieldAria(key, error)}
              value={chosen}
              onChange={(event) => set(key, event.target.value)}
            >
              <option value="">Automatic</option>
              {missing ? <option value={chosen}>{chosen} (not on the website now)</option> : null}
              {paintingChoices.map((choice) => (
                <option key={choice.slug} value={choice.slug}>
                  {choice.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      );
    }

    if (field.kind === "faq") {
      return (
        <fieldset key={key} className="space-y-3" data-field={key}>
          <legend className="sr-only">{label}</legend>
          <FaqEditor
            name={key}
            items={value as FaqDraft[]}
            onChange={(items) => set(key, items)}
            errors={errors}
            max={MAX_FAQ_ITEMS}
          />
        </fieldset>
      );
    }

    if (field.kind === "images") {
      return (
        <fieldset key={key} className="space-y-3">
          <legend className="text-sm font-medium">{label}</legend>
          <ImageUploader
            value={value as ImageDraft[]}
            onChange={(images) => set(key, images)}
            cloudinaryConfigured={cloudinaryConfigured}
            max={8}
            fallbackAlt="About photo"
            error={
              error ?? Object.entries(errors).find(([name]) => name.startsWith(`${key}.`))?.[1]
            }
          />
        </fieldset>
      );
    }

    let control: ReactNode;
    if (field.kind === "image") {
      control = (
        <ImageField
          id={fieldId(key)}
          value={value as string}
          onChange={(next) => set(key, next)}
          cloudinaryConfigured={cloudinaryConfigured}
          invalid={Boolean(error)}
        />
      );
    } else if (field.kind === "money") {
      control = (
        <MoneyInput
          {...fieldAria(key, error, field.hint)}
          value={value as string}
          onChange={(event) => set(key, event.target.value)}
        />
      );
    } else if (field.kind === "textarea") {
      control = (
        <Textarea
          {...fieldAria(key, error, field.hint)}
          value={value as string}
          onChange={(event) => set(key, event.target.value)}
          maxLength={field.max}
          rows={3}
        />
      );
    } else {
      control = (
        <Input
          {...fieldAria(key, error, field.hint)}
          value={value as string}
          onChange={(event) => set(key, event.target.value)}
          maxLength={field.max ?? 500}
          type={field.kind === "email" ? "email" : field.kind === "phone" ? "tel" : "text"}
          inputMode={field.kind === "number" ? "numeric" : field.kind === "url" ? "url" : undefined}
          autoCapitalize={field.kind === "list" || field.kind === "email" ? "none" : undefined}
        />
      );
    }

    return (
      <div key={key} className="space-y-1">
        <Field name={key} label={label} error={error} hint={field.hint}>
          {control}
        </Field>
        {badge}
      </div>
    );
  }

  const items = [
    ...TABS.map((tab) => ({
      id: tab.id,
      label: dirtyTabs.has(tab.id) ? `${tab.label} •` : tab.label,
      badge: Object.keys(errors).filter((name) =>
        tab.fields.some((field) => name === field.key || name.startsWith(`${field.key}.`)),
      ).length,
      content: (
        <form
          noValidate
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void saveTab(tab);
          }}
        >
          {tab.intro ? <p className="text-sm text-muted-foreground">{tab.intro}</p> : null}
          {tabError[tab.id] ? <FormAlert tone="error">{tabError[tab.id]}</FormAlert> : null}
          <div className="space-y-5 rounded-card border border-border bg-surface p-4 md:p-6">
            {tab.fields.map(renderField)}
            {tab.extra === "certificate" ? (
              <div className="space-y-1 border-t border-border pt-4">
                <Button asChild variant="outline">
                  <a href="/api/admin/settings/sample-certificate" target="_blank" rel="noopener">
                    <FileBadge className="size-4" aria-hidden />
                    Download sample certificate
                  </a>
                </Button>
                <p className="text-xs text-muted-foreground">
                  Uses the saved names and signature. Save this tab first to see your changes.
                </p>
              </div>
            ) : null}
          </div>
          <div className="sticky bottom-0 z-20 -mx-4 flex items-center gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:rounded-card md:border">
            <Button type="submit" disabled={savingTab !== null}>
              {savingTab === tab.id ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : null}
              Save {/^[A-Z]+$/.test(tab.label) ? tab.label : tab.label.toLowerCase()}
            </Button>
            {dirtyTabs.has(tab.id) ? (
              <span className="text-xs text-muted-foreground">Unsaved changes</span>
            ) : null}
          </div>
        </form>
      ),
    })),
    {
      id: "connections",
      label: "Connections",
      content: (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Keys for payments, photos and email are kept in the server file (.env), never here. This
            page only shows whether each one is set up.
          </p>
          <ul className="space-y-2">
            {integrations.map((item) => (
              <li
                key={item.name}
                className="flex items-start gap-3 rounded-card border border-border bg-surface p-4"
              >
                {item.configured ? (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                ) : (
                  <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
                )}
                <div>
                  <p className="font-medium">
                    {item.name}:{" "}
                    <span className={item.configured ? "text-success" : "text-warning"}>
                      {item.configured ? "configured" : "not configured"}
                    </span>
                  </p>
                  <p className="text-sm text-muted-foreground">{item.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ),
    },
  ];

  return <Tabs items={items} />;
}
