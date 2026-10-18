"use client";

import { ContentManager } from "@/components/admin/content-manager";
import { Field, fieldAria } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { SlugChangeWarning } from "@/components/admin/slug-change-warning";
import { StatusBadge } from "@/components/admin/status-badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { slugify } from "@/lib/slug";
import { categoryInputSchema } from "@/lib/validations/content";
import type { AdminCategory } from "@/services/categories";

interface CategoryForm {
  /** The category being edited ("" for a new one), so it is not offered as its own parent. */
  selfId: string;
  parentId: string;
  nameEn: string;
  nameHi: string;
  slug: string;
  savedSlug: string;
  imageUrl: string;
  isActive: boolean;
}

const BLANK: CategoryForm = {
  selfId: "",
  parentId: "",
  nameEn: "",
  nameHi: "",
  slug: "",
  savedSlug: "",
  imageUrl: "",
  isActive: true,
};

export function CategoriesManager({
  items,
  cloudinaryConfigured,
}: {
  items: AdminCategory[];
  cloudinaryConfigured: boolean;
}) {
  return (
    <ContentManager<AdminCategory, CategoryForm>
      endpoint="/api/admin/categories"
      noun="category"
      items={items}
      isEnabled={(item) => item.isActive}
      enabledLabel="Active"
      itemName={(item) => item.nameEn}
      empty="No categories yet. Add your first category, such as Radha Krishna."
      viewHref="/shop"
      schema={categoryInputSchema}
      blank={BLANK}
      toForm={(item) => ({
        selfId: item.id,
        parentId: item.parentId ?? "",
        nameEn: item.nameEn,
        nameHi: item.nameHi ?? "",
        slug: item.slug,
        savedSlug: item.slug,
        imageUrl: item.imageUrl ?? "",
        isActive: item.isActive,
      })}
      toPayload={(form) => ({
        nameEn: form.nameEn,
        nameHi: form.nameHi,
        // A new category gets its slug from the English name unless one was typed.
        slug: form.slug,
        imageUrl: form.imageUrl,
        parentId: form.parentId,
        isActive: form.isActive,
      })}
      deleteDescription={(item) =>
        item.childCount > 0
          ? `"${item.nameEn}" has ${item.childCount} sub-categor${item.childCount === 1 ? "y" : "ies"}. Move or delete them first, or switch it off instead.`
          : item.paintingCount > 0
            ? `${item.paintingCount} painting(s) still use "${item.nameEn}". Move them to another category first, or switch the category off instead.`
            : `"${item.nameEn}" will be removed from the website.`
      }
      summary={(item) => (
        <div className={`flex items-center gap-3 ${item.parentId ? "sm:pl-8" : ""}`}>
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of any host
            <img
              src={item.imageUrl}
              alt=""
              className="size-14 shrink-0 rounded-media border border-border object-cover"
            />
          ) : (
            <span className="size-14 shrink-0 rounded-media border border-dashed border-border" />
          )}
          <div className="min-w-0">
            <p className="truncate font-medium">
              {item.nameEn}
              {item.nameHi ? <span className="text-muted-foreground"> · {item.nameHi}</span> : null}
            </p>
            <p className="text-xs text-muted-foreground">
              {item.parentName ? `Inside ${item.parentName} · ` : ""}
              {item.paintingCount} painting{item.paintingCount === 1 ? "" : "s"}
              {item.childCount > 0
                ? ` · ${item.childCount} sub-categor${item.childCount === 1 ? "y" : "ies"}`
                : ""}{" "}
              · /{item.slug}
            </p>
            {!item.isActive ? <StatusBadge status="inactive" /> : null}
          </div>
        </div>
      )}
      fields={({ form, set, errors, editing }) => {
        const slugValue = form.slug || (editing ? "" : slugify(form.nameEn));
        return (
          <>
            <Field name="nameEn" label="Name (English)" error={errors.nameEn}>
              <Input
                {...fieldAria("nameEn", errors.nameEn)}
                value={form.nameEn}
                onChange={(event) => set("nameEn", event.target.value)}
                maxLength={100}
              />
            </Field>
            <Field
              name="parentId"
              label="Inside a main category (optional)"
              error={errors.parentId}
              hint="Makes this a sub-category, e.g. Lakshmi inside Devi. Opening the main category in the shop shows its sub-categories' paintings too."
            >
              <Select
                {...fieldAria("parentId", errors.parentId)}
                value={form.parentId}
                onChange={(event) => set("parentId", event.target.value)}
              >
                <option value="">None: this is a main category</option>
                {items
                  .filter((item) => !item.parentId && item.id !== form.selfId)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nameEn}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field name="nameHi" label="Name (Hindi)" error={errors.nameHi} hint="Optional.">
              <Input
                {...fieldAria("nameHi", errors.nameHi)}
                value={form.nameHi}
                onChange={(event) => set("nameHi", event.target.value)}
                maxLength={100}
                lang="hi"
              />
            </Field>
            <Field
              name="slug"
              label="Web address (slug)"
              error={errors.slug}
              hint="Made from the English name when left empty."
            >
              <Input
                {...fieldAria("slug", errors.slug)}
                value={form.slug}
                placeholder={slugValue}
                onChange={(event) => set("slug", event.target.value.toLowerCase())}
                maxLength={120}
                autoCapitalize="none"
                spellCheck={false}
              />
            </Field>
            <SlugChangeWarning
              saved={form.savedSlug}
              current={form.slug}
              pathPrefix="/shop?category="
            />
            <Field
              name="imageUrl"
              label="Cover photo"
              error={errors.imageUrl}
              hint="Shown on the home page category tiles."
            >
              <ImageField
                id="imageUrl"
                value={form.imageUrl}
                onChange={(value) => set("imageUrl", value)}
                cloudinaryConfigured={cloudinaryConfigured}
                invalid={Boolean(errors.imageUrl)}
              />
            </Field>
          </>
        );
      }}
    />
  );
}
