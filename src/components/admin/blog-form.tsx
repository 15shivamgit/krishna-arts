"use client";

import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field, fieldAria, FormSection } from "@/components/admin/field";
import {
  adminErrorMessage,
  focusFirstError,
  LIVE_MESSAGE,
  omit,
  serverFields,
  useUnsavedChangesWarning,
  validate,
  type FieldErrors,
} from "@/components/admin/form-utils";
import { ImageUploader, type ImageDraft } from "@/components/admin/image-uploader";
import { SlugChangeWarning } from "@/components/admin/slug-change-warning";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import { slugify } from "@/lib/slug";
import { blogInputSchema, MAX_BLOG_IMAGES, type BlogType } from "@/lib/validations/blog";
import { youtubeId } from "@/lib/youtube";
import type { AdminBlogPost } from "@/services/blog";

// Blog post form (06-admin-module.md, Blog). Same pattern as the painting form: strings while
// typing, one Zod schema here and on the server, warning before leaving with unsaved changes.

export const BLOG_TYPE_LABELS: Record<BlogType, string> = {
  STORY: "Story",
  PHOTOS: "Photo gallery",
  VIDEO: "Video",
  NEWSPAPER: "Newspaper / TV",
};

const TYPE_HINTS: Record<BlogType, string> = {
  STORY: "An article: the artists, a painting, an event. Write the text and add a few photos.",
  PHOTOS: "Mostly photos (mela, exhibition, a visit). A short text is enough.",
  VIDEO: "A YouTube video with a short text. The video's picture is used as the cover.",
  NEWSPAPER:
    "A newspaper or TV feature. Add a photo of the cutting and the newspaper's name and link.",
};

interface FormState {
  type: BlogType;
  titleEn: string;
  titleHi: string;
  slug: string;
  excerptEn: string;
  excerptHi: string;
  bodyEn: string;
  bodyHi: string;
  videoUrl: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  isPublished: boolean;
  isFeatured: boolean;
  images: ImageDraft[];
  metaTitle: string;
  metaDescription: string;
}

function fromPost(post: AdminBlogPost): FormState {
  return {
    type: post.type,
    titleEn: post.titleEn,
    titleHi: post.titleHi ?? "",
    slug: post.slug,
    excerptEn: post.excerptEn ?? "",
    excerptHi: post.excerptHi ?? "",
    bodyEn: post.bodyEn ?? "",
    bodyHi: post.bodyHi ?? "",
    videoUrl: post.videoUrl ?? "",
    sourceName: post.sourceName ?? "",
    sourceUrl: post.sourceUrl ?? "",
    publishedAt: post.publishedAt,
    isPublished: post.isPublished,
    isFeatured: post.isFeatured,
    images: post.images.map((image) => ({ ...image, alt: image.alt ?? "" })),
    metaTitle: post.metaTitle ?? "",
    metaDescription: post.metaDescription ?? "",
  };
}

function today(): string {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

function blank(): FormState {
  return {
    type: "STORY",
    titleEn: "",
    titleHi: "",
    slug: "",
    excerptEn: "",
    excerptHi: "",
    bodyEn: "",
    bodyHi: "",
    videoUrl: "",
    sourceName: "",
    sourceUrl: "",
    publishedAt: today(),
    isPublished: true,
    isFeatured: false,
    images: [],
    metaTitle: "",
    metaDescription: "",
  };
}

function toPayload(state: FormState, slug: string, expectedUpdatedAt?: string) {
  return {
    type: state.type,
    titleEn: state.titleEn,
    titleHi: state.titleHi,
    slug,
    excerptEn: state.excerptEn,
    excerptHi: state.excerptHi,
    bodyEn: state.bodyEn,
    bodyHi: state.bodyHi,
    videoUrl: state.videoUrl,
    sourceName: state.sourceName,
    sourceUrl: state.sourceUrl,
    publishedAt: state.publishedAt,
    isPublished: state.isPublished,
    isFeatured: state.isFeatured,
    images: state.images.map((image) => ({
      url: image.url,
      publicId: image.publicId,
      alt: image.alt,
    })),
    metaTitle: state.metaTitle,
    metaDescription: state.metaDescription,
    ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
  };
}

export function BlogForm({
  post,
  cloudinaryConfigured,
}: {
  post: AdminBlogPost | null;
  cloudinaryConfigured: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [saved, setSaved] = useState<AdminBlogPost | null>(post);
  const [state, setState] = useState<FormState>(() => (post ? fromPost(post) : blank()));
  const [initial, setInitial] = useState(() => JSON.stringify(state));
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const dirty = JSON.stringify(state) !== initial;
  useUnsavedChangesWarning(dirty);
  const slug = slugTouched ? state.slug : slugify(state.titleEn);
  const videoOk = !state.videoUrl.trim() || Boolean(youtubeId(state.videoUrl));

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((current) => ({ ...current, [key]: value }));
    if (errors[key]) {
      const rest = omit(errors, key);
      setErrors(rest);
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
    const checked = validate(blogInputSchema, payload);
    if (!checked.ok) {
      showErrors(checked.fields);
      return;
    }
    setSaving(true);
    const result = saved
      ? await apiRequest<AdminBlogPost>(`/api/admin/blog/${saved.id}`, "PATCH", payload)
      : await apiRequest<{ id: string; slug: string }>("/api/admin/blog", "POST", payload);
    setSaving(false);
    if (!result.ok) {
      showErrors(serverFields(result.error), adminErrorMessage(result.error));
      return;
    }
    setErrors({});
    if (saved) {
      const updated = result.data as AdminBlogPost;
      const next = fromPost(updated);
      setSaved(updated);
      setState(next);
      setInitial(JSON.stringify(next));
      toast.success(LIVE_MESSAGE, { label: "View", href: `/blog/${updated.slug}` });
      router.refresh();
    } else {
      const created = result.data as { id: string; slug: string };
      setInitial(JSON.stringify(state));
      toast.success(
        state.isPublished ? "Post added. Live on the website now." : "Post saved as hidden.",
        { label: "View", href: `/blog/${created.slug}` },
      );
      router.replace(`/admin/blog/${created.id}`);
    }
  }

  async function remove() {
    if (!saved) return;
    const result = await apiRequest(`/api/admin/blog/${saved.id}`, "DELETE");
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    setInitial(JSON.stringify(state));
    toast.success("Post deleted. It no longer shows on the website.");
    router.push("/admin/blog");
    router.refresh();
  }

  const seoTitle = state.metaTitle || `${state.titleEn || "Post title"} | Krishna Arts`;
  const seoDescription =
    state.metaDescription ||
    state.excerptEn ||
    state.bodyEn.slice(0, 160) ||
    "Stories from Krishna Arts.";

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
        <Field name="type" label="Type of post" error={errors.type} hint={TYPE_HINTS[state.type]}>
          <Select
            {...fieldAria("type", errors.type)}
            value={state.type}
            onChange={(event) => set("type", event.target.value as BlogType)}
          >
            {(Object.keys(BLOG_TYPE_LABELS) as BlogType[]).map((type) => (
              <option key={type} value={type}>
                {BLOG_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field name="titleEn" label="Title (English)" error={errors.titleEn}>
            <Input
              {...text("titleEn")}
              maxLength={200}
              placeholder="Our stall at the Sonpur Mela"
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
          hint={`The post's link: /blog/${slug || "..."}. Made from the English title; change only if needed.`}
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
        <SlugChangeWarning saved={saved?.slug} current={slug} pathPrefix="/blog/" />
        <Field
          name="publishedAt"
          label="Date"
          error={errors.publishedAt}
          hint="Shown on the post. Newest posts come first."
        >
          <Input {...text("publishedAt")} type="date" className="w-auto min-w-48" />
        </Field>
        <div className="grid gap-x-6 sm:grid-cols-2">
          <Checkbox
            label="Published"
            description="Shown on the website. Untick to keep it hidden while you work on it."
            checked={state.isPublished}
            onChange={(event) => set("isPublished", event.target.checked)}
          />
          <Checkbox
            label="Featured"
            description="Shown large at the top of the Blog page (the newest featured post)."
            checked={state.isFeatured}
            onChange={(event) => set("isFeatured", event.target.checked)}
          />
        </div>
      </FormSection>

      <FormSection
        title="2. Text"
        description="Plain text. A blank line starts a new paragraph. Hindi is optional."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            name="excerptEn"
            label="Short summary (English)"
            error={errors.excerptEn}
            hint="One or two lines for the card on the Blog page. Empty = start of the text."
          >
            <Textarea {...text("excerptEn")} rows={3} maxLength={300} />
          </Field>
          <Field name="excerptHi" label="Short summary (Hindi)" error={errors.excerptHi}>
            <Textarea {...text("excerptHi")} rows={3} maxLength={300} lang="hi" />
          </Field>
        </div>
        <Field name="bodyEn" label="Full text (English)" error={errors.bodyEn}>
          <Textarea {...text("bodyEn")} rows={10} maxLength={20_000} />
        </Field>
        <Field
          name="bodyHi"
          label="Full text (Hindi)"
          error={errors.bodyHi}
          hint="Optional. English is shown when empty."
        >
          <Textarea {...text("bodyHi")} rows={10} maxLength={20_000} lang="hi" />
        </Field>
      </FormSection>

      <FormSection
        title="3. Photos"
        description={`Up to ${MAX_BLOG_IMAGES}. The first photo is the cover; the rest show as a gallery (tap to enlarge).`}
      >
        <ImageUploader
          value={state.images}
          onChange={(images) => set("images", images)}
          cloudinaryConfigured={cloudinaryConfigured}
          max={MAX_BLOG_IMAGES}
          fallbackAlt={state.titleEn}
          error={errors.images}
          help="Mela stall, visitors, the artists at work, newspaper cuttings. Clear, bright photos look best."
        />
      </FormSection>

      <FormSection
        title="4. Video and newspaper (optional)"
        description="Fill in what fits this post."
      >
        <Field
          name="videoUrl"
          label="YouTube link"
          error={errors.videoUrl}
          hint="Plays inside the post. Required for a Video post."
        >
          <Input
            {...text("videoUrl")}
            inputMode="url"
            placeholder="https://www.youtube.com/watch?v=..."
          />
        </Field>
        {!videoOk ? (
          <p className="text-sm text-warning">This does not look like a YouTube link.</p>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            name="sourceName"
            label="Newspaper or channel name"
            error={errors.sourceName}
            hint='e.g. "Dainik Jagran, Patna" or "News18 Bihar".'
          >
            <Input {...text("sourceName")} maxLength={120} />
          </Field>
          <Field
            name="sourceUrl"
            label="Link to the original"
            error={errors.sourceUrl}
            hint="Optional. Opens the newspaper's or channel's page."
          >
            <Input {...text("sourceUrl")} inputMode="url" placeholder="https://..." />
          </Field>
        </div>
      </FormSection>

      <details className="group rounded-card border border-border bg-surface p-4 md:p-6">
        <summary className="cursor-pointer text-lg font-semibold text-secondary">
          5. Google search (optional)
        </summary>
        <div className="mt-4 space-y-4">
          <Field
            name="metaTitle"
            label={`Search title (${state.metaTitle.length}/70)`}
            error={errors.metaTitle}
            hint="Leave empty to use the post title."
          >
            <Input {...text("metaTitle")} maxLength={70} />
          </Field>
          <Field
            name="metaDescription"
            label={`Search description (${state.metaDescription.length}/160)`}
            error={errors.metaDescription}
            hint="Leave empty to use the summary."
          >
            <Textarea {...text("metaDescription")} rows={3} maxLength={160} />
          </Field>
          <div className="rounded-btn border border-border p-3" aria-label="Google preview">
            <p className="truncate text-xs text-muted-foreground">
              krishnaarts.com › blog › {slug || "..."}
            </p>
            <p className="truncate text-base text-[#1a0dab] dark:text-[#8ab4f8]">{seoTitle}</p>
            <p className="line-clamp-2 text-sm text-muted-foreground">{seoDescription}</p>
          </div>
        </div>
      </details>

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:rounded-card md:border">
        <Button type="submit" disabled={saving} className="min-w-32">
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {saved ? "Save changes" : "Add post"}
        </Button>
        {saved?.isPublished ? (
          <Button asChild variant="outline">
            <Link href={`/blog/${saved.slug}`} target="_blank" rel="noopener">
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
        title="Delete this post?"
        description="It disappears from the website for good, together with its photos. To only hide it, untick Published instead."
        confirmLabel="Delete post"
        destructive
        onConfirm={remove}
      />
    </form>
  );
}
