"use client";

import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { ZodType } from "zod";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import {
  adminErrorMessage,
  focusFirstError,
  LIVE_MESSAGE,
  omit,
  serverFields,
  validate,
  type FieldErrors,
} from "@/components/admin/form-utils";
import { SortableList } from "@/components/admin/sortable-list";
import { Toggle } from "@/components/admin/toggle";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";

// Shared screen for categories, banners, media and testimonials (06-admin-module.md, modules
// 5-8): a drag-sortable list with an on/off switch per item, and an editor that slides in from
// the right (full width on phones). Every save shows "Live on the website now".

export interface FieldsProps<F> {
  form: F;
  set: <K extends keyof F>(key: K, value: F[K]) => void;
  errors: FieldErrors;
  editing: boolean;
}

interface ContentManagerProps<T extends { id: string }, F> {
  endpoint: string;
  /** "category", "banner" ... used in buttons and messages. */
  noun: string;
  items: T[];
  isEnabled: (item: T) => boolean;
  /** "Active" or "Published". */
  enabledLabel: string;
  summary: (item: T) => ReactNode;
  itemName: (item: T) => string;
  empty: string;
  schema: ZodType;
  blank: F;
  toForm: (item: T) => F;
  toPayload: (form: F) => unknown;
  fields: (props: FieldsProps<F>) => ReactNode;
  viewHref: string;
  deleteDescription?: (item: T) => string;
  /** False for lists whose order does not matter on the website (coupons): no drag handles. */
  sortable?: boolean;
  /** Extra line under the list header, e.g. "Up to 3 banners can be active". */
  note?: ReactNode;
}

export function ContentManager<T extends { id: string }, F>({
  endpoint,
  noun,
  items: initialItems,
  isEnabled,
  enabledLabel,
  summary,
  itemName,
  empty,
  schema,
  blank,
  toForm,
  toPayload,
  fields,
  viewHref,
  deleteDescription,
  note,
  sortable = true,
}: ContentManagerProps<T, F>) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(initialItems);
  const [editing, setEditing] = useState<T | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<F>(blank);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);

  async function reload() {
    const result = await apiRequest<T[]>(endpoint, "GET");
    if (result.ok) setItems(result.data);
    router.refresh();
  }

  function openEditor(item: T | null) {
    setEditing(item);
    setForm(item ? toForm(item) : blank);
    setErrors({});
    setFormError(null);
    setOpen(true);
  }

  function set<K extends keyof F>(key: K, value: F[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    const name = String(key);
    if (errors[name]) setErrors((current) => omit(current, name));
  }

  async function save() {
    const payload = toPayload(form);
    const checked = validate(schema, payload);
    if (!checked.ok) {
      setErrors(checked.fields);
      setFormError("Please check the highlighted fields.");
      focusFirstError(checked.fields);
      return;
    }
    setSaving(true);
    const result = editing
      ? await apiRequest(`${endpoint}/${editing.id}`, "PATCH", payload)
      : await apiRequest(endpoint, "POST", payload);
    setSaving(false);
    if (!result.ok) {
      const fieldErrors = serverFields(result.error);
      setErrors(fieldErrors);
      setFormError(adminErrorMessage(result.error));
      focusFirstError(fieldErrors);
      return;
    }
    setOpen(false);
    toast.success(LIVE_MESSAGE, { label: "View", href: viewHref });
    await reload();
  }

  async function setEnabled(item: T, enabled: boolean) {
    setBusyId(item.id);
    const result = await apiRequest(`${endpoint}/${item.id}`, "PATCH", { enabled });
    setBusyId(null);
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    toast.success(LIVE_MESSAGE, { label: "View", href: viewHref });
    await reload();
  }

  async function reorder(next: T[]) {
    const previous = items;
    setItems(next);
    const result = await apiRequest(`${endpoint}/reorder`, "POST", {
      ids: next.map((item) => item.id),
    });
    if (!result.ok) {
      setItems(previous);
      toast.error(adminErrorMessage(result.error));
      return;
    }
    toast.success("New order saved. Live on the website now.");
  }

  async function remove() {
    if (!deleting) return;
    const result = await apiRequest(`${endpoint}/${deleting.id}`, "DELETE");
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    toast.success(`${capitalize(noun)} deleted.`);
    await reload();
  }

  const row = (item: T) => (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">{summary(item)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 pr-2 text-sm">
          <Toggle
            checked={isEnabled(item)}
            label={`${enabledLabel}: ${itemName(item)}`}
            disabled={busyId === item.id}
            onChange={(next) => void setEnabled(item, next)}
          />
          {enabledLabel}
        </label>
        <Button size="sm" variant="outline" onClick={() => openEditor(item)}>
          <Pencil className="size-4" aria-hidden />
          Edit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive"
          onClick={() => setDeleting(item)}
          aria-label={`Delete ${itemName(item)}`}
        >
          <Trash2 className="size-4" aria-hidden />
          <span className="sr-only sm:not-sr-only">Delete</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          {sortable && items.length > 1
            ? "Drag, or use the arrows, to change the order on the website. "
            : ""}
          {note}
        </div>
        <Button onClick={() => openEditor(null)}>
          <Plus className="size-4" aria-hidden />
          Add {noun}
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-card border border-dashed border-border bg-surface p-10 text-center">
          <p className="font-medium">{empty}</p>
          <Button className="mt-4" onClick={() => openEditor(null)}>
            <Plus className="size-4" aria-hidden />
            Add {noun}
          </Button>
        </div>
      ) : sortable ? (
        <SortableList
          label={`${capitalize(noun)} order`}
          items={items}
          getId={(item) => item.id}
          onReorder={(next) => void reorder(next)}
          renderItem={(item) => row(item)}
        />
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="rounded-card border border-border bg-surface p-3">
              {row(item)}
            </li>
          ))}
        </ul>
      )}

      <Sheet open={open} onOpenChange={(next) => !saving && setOpen(next)}>
        <SheetContent
          side="right"
          closeLabel="Close"
          className="w-full max-w-lg overflow-y-auto sm:w-[90%]"
        >
          <SheetTitle className="pr-10 font-heading text-xl">
            {editing ? `Edit ${noun}` : `Add ${noun}`}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Fill in the fields and press Save.
          </SheetDescription>
          <form
            noValidate
            className="flex flex-1 flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
            {fields({ form, set, errors, editing: editing !== null })}
            <div className="sticky bottom-0 -mx-6 mt-auto flex gap-2 border-t border-border bg-surface px-6 py-3">
              <Button type="submit" disabled={saving} className="flex-1 sm:flex-none">
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Save
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`Delete this ${noun}?`}
        description={
          deleting
            ? (deleteDescription?.(deleting) ??
              `"${itemName(deleting)}" will be removed from the website. This cannot be undone.`)
            : ""
        }
        confirmLabel={`Delete ${noun}`}
        destructive
        onConfirm={remove}
      />
    </div>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
