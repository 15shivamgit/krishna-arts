"use client";

import { BadgeCheck, ExternalLink, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field, fieldAria, FormSection } from "@/components/admin/field";
import {
  adminErrorMessage,
  focusFirstError,
  LIVE_MESSAGE,
  omit,
  serverFields,
  toIndiaDateTimeInput,
  useUnsavedChangesWarning,
  validate,
  type FieldErrors,
} from "@/components/admin/form-utils";
import { ImageUploader, type ImageDraft } from "@/components/admin/image-uploader";
import { MoneyInput, rupeesToPaise } from "@/components/admin/money-input";
import { SlugChangeWarning } from "@/components/admin/slug-change-warning";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import { formatINR, paiseToInput } from "@/lib/money";
import { percentOff } from "@/lib/pricing";
import { formatSize } from "@/lib/size";
import { slugify } from "@/lib/slug";
import { formatTags, MAX_TAGS, parseTags } from "@/lib/tags";
import {
  MATERIAL_SUGGESTIONS,
  MAX_PAINTING_IMAGES,
  paintingInputSchema,
} from "@/lib/validations/painting";
import type { AdminPainting } from "@/services/paintings";

// One page, six sections (06-admin-module.md, module 4). Values are kept as strings while typing
// and converted once on save; the same Zod schema runs here and on the server.

interface FormState {
  titleEn: string;
  titleHi: string;
  slug: string;
  categoryId: string;
  isPublished: boolean;
  isFeatured: boolean;
  price: string;
  offerPrice: string;
  offerStartsAt: string;
  offerEndsAt: string;
  stock: string;
  widthCm: string;
  heightCm: string;
  sizeNote: string;
  material: string;
  isFramed: boolean;
  weightGrams: string;
  dispatchDays: string;
  descriptionEn: string;
  descriptionHi: string;
  images: ImageDraft[];
  /** Hashtags as typed: "#diwali #pooja room". */
  tags: string;
  metaTitle: string;
  metaDescription: string;
}

function fromPainting(painting: AdminPainting): FormState {
  return {
    titleEn: painting.titleEn,
    titleHi: painting.titleHi ?? "",
    slug: painting.slug,
    categoryId: painting.categoryId,
    isPublished: painting.isPublished,
    isFeatured: painting.isFeatured,
    price: paiseToInput(painting.price),
    offerPrice: painting.offerPrice === null ? "" : paiseToInput(painting.offerPrice),
    offerStartsAt: toIndiaDateTimeInput(painting.offerStartsAt),
    offerEndsAt: toIndiaDateTimeInput(painting.offerEndsAt),
    stock: String(painting.stock),
    widthCm: String(painting.widthCm),
    heightCm: String(painting.heightCm),
    sizeNote: painting.sizeNote ?? "",
    material: painting.material,
    isFramed: painting.isFramed,
    weightGrams: painting.weightGrams === null ? "" : String(painting.weightGrams),
    dispatchDays: String(painting.dispatchDays),
    descriptionEn: painting.descriptionEn ?? "",
    descriptionHi: painting.descriptionHi ?? "",
    images: painting.images.map((image) => ({ ...image, alt: image.alt ?? "" })),
    tags: formatTags(painting.tags),
    metaTitle: painting.metaTitle ?? "",
    metaDescription: painting.metaDescription ?? "",
  };
}

function blank(defaultDispatchDays: number, categoryId: string): FormState {
  return {
    titleEn: "",
    titleHi: "",
    slug: "",
    categoryId,
    isPublished: true,
    isFeatured: false,
    price: "",
    offerPrice: "",
    offerStartsAt: "",
    offerEndsAt: "",
    stock: "1",
    widthCm: "",
    heightCm: "",
    sizeNote: "",
    material: MATERIAL_SUGGESTIONS[0],
    isFramed: false,
    weightGrams: "",
    dispatchDays: String(defaultDispatchDays),
    descriptionEn: "",
    descriptionHi: "",
    images: [],
    tags: "",
    metaTitle: "",
    metaDescription: "",
  };
}

const number = (value: string): number | undefined =>
  value.trim() === "" ? undefined : Number(value.trim().replace(",", "."));

function toPayload(state: FormState, slug: string, expectedUpdatedAt?: string) {
  return {
    titleEn: state.titleEn,
    titleHi: state.titleHi,
    slug,
    categoryId: state.categoryId,
    isPublished: state.isPublished,
    isFeatured: state.isFeatured,
    price: rupeesToPaise(state.price) ?? undefined,
    offerPrice: state.offerPrice.trim() ? (rupeesToPaise(state.offerPrice) ?? undefined) : null,
    offerStartsAt: state.offerStartsAt,
    offerEndsAt: state.offerEndsAt,
    stock: number(state.stock),
    widthCm: number(state.widthCm),
    heightCm: number(state.heightCm),
    sizeNote: state.sizeNote,
    material: state.material,
    isFramed: state.isFramed,
    weightGrams: number(state.weightGrams) ?? null,
    dispatchDays: number(state.dispatchDays),
    descriptionEn: state.descriptionEn,
    descriptionHi: state.descriptionHi,
    images: state.images.map((image) => ({
      url: image.url,
      publicId: image.publicId,
      alt: image.alt,
    })),
    tags: parseTags(state.tags),
    metaTitle: state.metaTitle,
    metaDescription: state.metaDescription,
    ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
  };
}

const REASON_LABEL: Record<string, string> = {
  INITIAL: "Added",
  SALE: "Sold online",
  CANCEL_RESTORE: "Order cancelled",
  SOLD_OFFLINE: "Sold offline",
  ADJUSTMENT: "Stock corrected",
};

export function PaintingForm({
  painting,
  categories,
  cloudinaryConfigured,
  defaultDispatchDays,
}: {
  painting: AdminPainting | null;
  /** Main categories each followed by their sub-categories (listAdminCategories). */
  categories: { id: string; nameEn: string; isActive: boolean; parentId?: string | null }[];
  cloudinaryConfigured: boolean;
  defaultDispatchDays: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [saved, setSaved] = useState<AdminPainting | null>(painting);
  const [state, setState] = useState<FormState>(() =>
    painting ? fromPainting(painting) : blank(defaultDispatchDays, categories[0]?.id ?? ""),
  );
  const [initial, setInitial] = useState(() => JSON.stringify(state));
  const [slugTouched, setSlugTouched] = useState(Boolean(painting));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [soldOpen, setSoldOpen] = useState(false);
  const [soldNote, setSoldNote] = useState("");
  const [soldBusy, setSoldBusy] = useState(false);

  const dirty = JSON.stringify(state) !== initial;
  useUnsavedChangesWarning(dirty);

  const slug = slugTouched ? state.slug : slugify(state.titleEn);
  const sizePreview = useMemo(() => {
    const width = number(state.widthCm);
    const height = number(state.heightCm);
    return width && height && width > 0 && height > 0 ? formatSize(width, height) : null;
  }, [state.widthCm, state.heightCm]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((current) => ({ ...current, [key]: value }));
    if (errors[key]) {
      const rest = omit(errors, key);
      setErrors(rest);
      // The top message goes away once every highlighted field has been fixed.
      if (Object.keys(rest).length === 0) setFormError(null);
    }
  }

  function text(key: keyof FormState) {
    return {
      value: state[key] as string,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        set(key, event.target.value as never),
      ...fieldAria(key, errors[key]),
    };
  }

  function showErrors(fields: FieldErrors, message?: string) {
    setErrors(fields);
    setFormError(message ?? "Please check the highlighted fields.");
    focusFirstError(fields);
  }

  async function save() {
    setFormError(null);
    const payload = toPayload(state, slug, saved?.updatedAt);
    const checked = validate(paintingInputSchema, payload);
    if (!checked.ok) {
      showErrors(checked.fields);
      return;
    }
    setSaving(true);
    const result = saved
      ? await apiRequest<AdminPainting>(`/api/admin/paintings/${saved.id}`, "PATCH", payload)
      : await apiRequest<{ id: string; slug: string }>("/api/admin/paintings", "POST", payload);
    setSaving(false);
    if (!result.ok) {
      showErrors(serverFields(result.error), adminErrorMessage(result.error));
      return;
    }
    setErrors({});
    if (saved) {
      const updated = result.data as AdminPainting;
      const next = fromPainting(updated);
      setSaved(updated);
      setState(next);
      setInitial(JSON.stringify(next));
      toast.success(LIVE_MESSAGE, { label: "View", href: `/shop/${updated.slug}` });
      router.refresh();
    } else {
      const created = result.data as { id: string; slug: string };
      setInitial(JSON.stringify(state));
      toast.success("Painting added. Live on the website now.", {
        label: "View",
        href: `/shop/${created.slug}`,
      });
      router.replace(`/admin/paintings/${created.id}`);
    }
  }

  /** After a stock action, pick up the new stock and updatedAt without losing other edits. */
  async function refreshStock() {
    if (!saved) return;
    const result = await apiRequest<AdminPainting>(`/api/admin/paintings/${saved.id}`, "GET");
    if (!result.ok) return;
    setSaved(result.data);
    const stock = String(result.data.stock);
    setState((current) => ({ ...current, stock }));
    setInitial((current) => JSON.stringify({ ...JSON.parse(current), stock }));
  }

  async function markSold() {
    if (!saved) return;
    if (soldNote.trim().length < 2) {
      toast.error('Write where or to whom it was sold, e.g. "Patna mela".');
      return;
    }
    setSoldBusy(true);
    const result = await apiRequest(`/api/admin/paintings/${saved.id}/stock`, "POST", {
      action: "sold",
      note: soldNote,
    });
    setSoldBusy(false);
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    setSoldOpen(false);
    setSoldNote("");
    await refreshStock();
    toast.success("Marked as sold. The website now shows it as Sold.");
  }

  async function remove() {
    if (!saved) return;
    const result = await apiRequest(`/api/admin/paintings/${saved.id}`, "DELETE");
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    setInitial(JSON.stringify(state));
    toast.success("Painting deleted. It no longer shows on the website.");
    router.push("/admin/paintings");
    router.refresh();
  }

  const soldOut = saved !== null && saved.stock === 0;
  // "Shows ₹15,999 instead of ₹18,500 (13% off)" while typing.
  const listPaise = rupeesToPaise(state.price);
  const offerPaise = rupeesToPaise(state.offerPrice);
  const offerPreview =
    listPaise && offerPaise && offerPaise < listPaise
      ? `Shows ${formatINR(offerPaise)} instead of ${formatINR(listPaise)} (${percentOff(listPaise, offerPaise)}% off).`
      : null;
  const seoTitle = state.metaTitle || `${state.titleEn || "Painting title"} | Krishna Arts`;
  const seoDescription =
    state.metaDescription ||
    state.descriptionEn.slice(0, 160) ||
    "Handmade gold foil painting by Krishna Arts.";

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="space-y-6"
    >
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

      <FormSection title="1. Basic details">
        <div className="grid gap-4 md:grid-cols-2">
          <Field name="titleEn" label="Title (English)" error={errors.titleEn}>
            <Input
              {...text("titleEn")}
              maxLength={200}
              placeholder="Radha Krishna under the Kadamba tree"
            />
          </Field>
          <Field
            name="titleHi"
            label="Title (Hindi)"
            error={errors.titleHi}
            hint="Optional. English is shown when empty."
          >
            <Input {...text("titleHi")} maxLength={200} lang="hi" />
          </Field>
        </div>
        <Field
          name="slug"
          label="Web address (slug)"
          error={errors.slug}
          hint={`The painting's link: /shop/${slug || "..."}. Made from the English title; change only if needed.`}
        >
          <Input
            {...fieldAria("slug", errors.slug)}
            value={slug}
            onChange={(event) => {
              setSlugTouched(true);
              set("slug", event.target.value.toLowerCase());
            }}
            maxLength={160}
            autoCapitalize="none"
            spellCheck={false}
          />
        </Field>
        <SlugChangeWarning saved={saved?.slug} current={slug} pathPrefix="/shop/" />
        <Field name="categoryId" label="Category" error={errors.categoryId}>
          <Select
            {...fieldAria("categoryId", errors.categoryId)}
            value={state.categoryId}
            onChange={(event) => set("categoryId", event.target.value)}
          >
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.parentId ? "— " : ""}
                {category.nameEn}
                {category.isActive ? "" : " (hidden)"}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-x-6 sm:grid-cols-2">
          <Checkbox
            label="Published"
            description="Shown on the website. Untick to hide it while you work on it."
            checked={state.isPublished}
            onChange={(event) => set("isPublished", event.target.checked)}
          />
          <Checkbox
            label="Featured on home page"
            description="Shown in the home page's featured section."
            checked={state.isFeatured}
            onChange={(event) => set("isFeatured", event.target.checked)}
          />
        </div>
      </FormSection>

      <FormSection title="2. Price and stock">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="price"
            label="Price (₹)"
            error={errors.price}
            hint="Final price; shipping is added at checkout."
          >
            <MoneyInput
              {...fieldAria("price", errors.price)}
              value={state.price}
              onChange={(event) => set("price", event.target.value)}
              placeholder="18500"
            />
          </Field>
          <Field
            name="stock"
            label="Stock"
            error={errors.stock}
            hint="1 for a single original. 0 means sold."
          >
            <Input {...text("stock")} inputMode="numeric" />
          </Field>
        </div>
        <fieldset className="space-y-3 rounded-card border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Offer (optional)</legend>
          <p className="text-xs text-muted-foreground">
            A lower price for a while. The website shows the old price struck through and the % off;
            coupons do not apply to a painting on offer. Leave the dates empty to start now and run
            until you clear the offer price.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="offerPrice" label="Offer price (₹)" error={errors.offerPrice}>
              <MoneyInput
                {...fieldAria("offerPrice", errors.offerPrice)}
                value={state.offerPrice}
                onChange={(event) => set("offerPrice", event.target.value)}
                placeholder="15999"
              />
            </Field>
            <Field name="offerStartsAt" label="Starts (optional)" error={errors.offerStartsAt}>
              <Input
                {...fieldAria("offerStartsAt", errors.offerStartsAt)}
                type="datetime-local"
                value={state.offerStartsAt}
                onChange={(event) => set("offerStartsAt", event.target.value)}
              />
            </Field>
            <Field name="offerEndsAt" label="Ends (optional)" error={errors.offerEndsAt}>
              <Input
                {...fieldAria("offerEndsAt", errors.offerEndsAt)}
                type="datetime-local"
                value={state.offerEndsAt}
                onChange={(event) => set("offerEndsAt", event.target.value)}
              />
            </Field>
          </div>
          {offerPreview ? <p className="text-sm text-success">{offerPreview}</p> : null}
        </fieldset>
        {saved ? (
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={soldOut ? "sold" : "available"} />
            {soldOut ? (
              <span className="text-sm text-muted-foreground">
                This painting is sold. Set stock to 1 and save if it is available again.
              </span>
            ) : (
              <Button type="button" variant="maroon" onClick={() => setSoldOpen(true)}>
                <BadgeCheck className="size-4" aria-hidden />
                Mark sold (sold offline)
              </Button>
            )}
          </div>
        ) : null}
        {saved && saved.stockHistory.length > 0 ? (
          <details className="text-sm">
            <summary className="cursor-pointer py-2 text-muted-foreground">Stock history</summary>
            <ul className="mt-2 space-y-1">
              {saved.stockHistory.map((entry, index) => (
                <li key={index} className="flex flex-wrap gap-x-3 text-muted-foreground">
                  <span className="tabular-nums">
                    {new Date(entry.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <span className="font-medium text-foreground">
                    {REASON_LABEL[entry.reason] ?? entry.reason} ({entry.change > 0 ? "+" : ""}
                    {entry.change})
                  </span>
                  {entry.note ? <span>{entry.note}</span> : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </FormSection>

      <FormSection title="3. Size and details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="widthCm" label="Width (cm)" error={errors.widthCm}>
            <Input {...text("widthCm")} inputMode="decimal" placeholder="45.7" />
          </Field>
          <Field name="heightCm" label="Height (cm)" error={errors.heightCm}>
            <Input {...text("heightCm")} inputMode="decimal" placeholder="61" />
          </Field>
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {sizePreview ? (
            <>
              Shown on the website as <strong className="text-foreground">{sizePreview}</strong>
            </>
          ) : (
            "Enter width and height to see the size in inches."
          )}
        </p>
        <Field
          name="sizeNote"
          label="Size note"
          error={errors.sizeNote}
          hint='Optional, e.g. "Size without frame".'
        >
          <Input {...text("sizeNote")} maxLength={120} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="material" label="Material" error={errors.material}>
            <Input {...text("material")} list="material-suggestions" maxLength={120} />
          </Field>
          <datalist id="material-suggestions">
            {MATERIAL_SUGGESTIONS.map((material) => (
              <option key={material} value={material} />
            ))}
          </datalist>
          <Field
            name="weightGrams"
            label="Weight with packing (grams)"
            error={errors.weightGrams}
            hint="Optional. Helps with courier booking."
          >
            <Input {...text("weightGrams")} inputMode="numeric" />
          </Field>
          <Field
            name="dispatchDays"
            label="Dispatch in (days)"
            error={errors.dispatchDays}
            hint="Days to pack and hand to the courier."
          >
            <Input {...text("dispatchDays")} inputMode="numeric" />
          </Field>
        </div>
        <Checkbox
          label="Comes with a frame"
          checked={state.isFramed}
          onChange={(event) => set("isFramed", event.target.checked)}
        />
      </FormSection>

      <FormSection
        title="4. Description and hashtags"
        description="Plain text. A blank line starts a new paragraph."
      >
        <Field name="descriptionEn" label="Description (English)" error={errors.descriptionEn}>
          <Textarea {...text("descriptionEn")} rows={6} maxLength={5000} />
        </Field>
        <Field
          name="descriptionHi"
          label="Description (Hindi)"
          error={errors.descriptionHi}
          hint="Optional. English is shown when empty."
        >
          <Textarea {...text("descriptionHi")} rows={6} maxLength={5000} lang="hi" />
        </Field>
        <Field
          name="tags"
          label="Hashtags (optional)"
          error={
            errors.tags ?? Object.entries(errors).find(([key]) => key.startsWith("tags."))?.[1]
          }
          hint={`Up to ${MAX_TAGS}, e.g. #diwali #gift #pooja room. Shown on the painting page; buyers find the painting by searching them.`}
        >
          <Input {...text("tags")} placeholder="#diwali #gift" autoCapitalize="none" />
        </Field>
        {parseTags(state.tags).length > 0 ? (
          <p className="flex flex-wrap gap-2 text-sm">
            {parseTags(state.tags).map((tag) => (
              <span key={tag} className="rounded-full border border-border px-2.5 py-0.5">
                #{tag}
              </span>
            ))}
          </p>
        ) : null}
      </FormSection>

      <FormSection
        title="5. Photos"
        description={`Up to ${MAX_PAINTING_IMAGES}. The first photo is the cover in the shop.`}
      >
        <ImageUploader
          value={state.images}
          onChange={(images) => set("images", images)}
          cloudinaryConfigured={cloudinaryConfigured}
          max={MAX_PAINTING_IMAGES}
          fallbackAlt={state.titleEn}
          error={errors.images}
          help="Add a close-up of the foil and a photo on a wall: buyers love to see the shine and the size."
        />
      </FormSection>

      <details className="group rounded-card border border-border bg-surface p-4 md:p-6">
        <summary className="cursor-pointer text-lg font-semibold text-secondary">
          6. Google search (optional)
        </summary>
        <div className="mt-4 space-y-4">
          <Field
            name="metaTitle"
            label={`Search title (${state.metaTitle.length}/70)`}
            error={errors.metaTitle}
            hint="Leave empty to use the painting title."
          >
            <Input {...text("metaTitle")} maxLength={70} />
          </Field>
          <Field
            name="metaDescription"
            label={`Search description (${state.metaDescription.length}/160)`}
            error={errors.metaDescription}
            hint="Leave empty to use the start of the description."
          >
            <Textarea {...text("metaDescription")} rows={3} maxLength={160} />
          </Field>
          <div className="rounded-btn border border-border p-3" aria-label="Google preview">
            <p className="truncate text-xs text-muted-foreground">
              krishnaarts.com › shop › {slug || "..."}
            </p>
            <p className="truncate text-base text-[#1a0dab] dark:text-[#8ab4f8]">{seoTitle}</p>
            <p className="line-clamp-2 text-sm text-muted-foreground">{seoDescription}</p>
          </div>
        </div>
      </details>

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:rounded-card md:border">
        <Button type="submit" disabled={saving} className="min-w-32">
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {saved ? "Save changes" : "Add painting"}
        </Button>
        {saved ? (
          <Button asChild variant="outline">
            <Link href={`/shop/${saved.slug}`} target="_blank" rel="noopener">
              <ExternalLink className="size-4" aria-hidden />
              View
            </Link>
          </Button>
        ) : null}
        {dirty ? <span className="text-xs text-muted-foreground">Unsaved changes</span> : null}
        {saved ? (
          <Button
            type="button"
            variant="ghost"
            className="ml-auto text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="size-4" aria-hidden />
            Delete
          </Button>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this painting?"
        description="It disappears from the website and from this list. Past orders and certificates that include it are kept."
        confirmLabel="Delete painting"
        destructive
        onConfirm={remove}
      />

      <Dialog open={soldOpen} onOpenChange={(open) => !soldBusy && setSoldOpen(open)}>
        <DialogContent>
          <DialogTitle className="font-heading text-xl">Mark as sold</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Use this when the painting was sold outside the website (at a mela or in person). Stock
            becomes 0 and the website shows it as Sold.
          </DialogDescription>
          <div className="space-y-1.5">
            <label htmlFor="sold-note" className="text-sm font-medium">
              Where or to whom was it sold?
            </label>
            <Input
              id="sold-note"
              value={soldNote}
              onChange={(event) => setSoldNote(event.target.value)}
              placeholder="Patna Saras Mela, 12 March"
              maxLength={255}
            />
          </div>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost" disabled={soldBusy}>
                Cancel
              </Button>
            </DialogClose>
            <Button variant="maroon" onClick={() => void markSold()} disabled={soldBusy}>
              {soldBusy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Mark sold
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
}
