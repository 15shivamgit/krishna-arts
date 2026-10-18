"use client";

import { useEffect } from "react";
import type { ZodType } from "zod";
import type { ApiErrorInfo } from "@/lib/client-api";

// Helpers shared by admin forms. Admin is English only: admin schemas carry English messages, and
// the generic fallback key from validations/common.ts is turned into a sentence here.

export type FieldErrors = Record<string, string>;

export function readable(message: string): string {
  return message.startsWith("validation.") ? "Please check this field." : message;
}

/** Server field errors with readable messages. */
export function serverFields(error: ApiErrorInfo): FieldErrors {
  return Object.fromEntries(
    Object.entries(error.fields ?? {}).map(([key, message]) => [key, readable(message)]),
  );
}

/** Runs the shared Zod schema in the browser: the parsed value, or errors keyed "a.b.0". */
export function validate<S extends ZodType>(
  schema: S,
  value: unknown,
): { ok: true; data: unknown } | { ok: false; fields: FieldErrors } {
  const result = schema.safeParse(value);
  if (result.success) return { ok: true, data: result.data };
  const fields: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= readable(issue.message);
  }
  return { ok: false, fields };
}

/** The message an admin sees for a failed save. */
export function adminErrorMessage(error: ApiErrorInfo): string {
  if (error.code === "VALIDATION_ERROR" && error.fields && Object.keys(error.fields).length > 1) {
    return "Please check the highlighted fields.";
  }
  if (error.code === "UNAUTHENTICATED") return "Your session ended. Please log in again.";
  const only = error.fields ? Object.values(error.fields)[0] : undefined;
  if (error.code === "VALIDATION_ERROR" && only) return readable(only);
  return error.message;
}

/** Scrolls the first invalid field into view so the owner sees what to fix (phones especially). */
export function focusFirstError(fields: FieldErrors): void {
  const first = Object.keys(fields)[0];
  if (!first) return;
  window.requestAnimationFrame(() => {
    const element =
      document.querySelector<HTMLElement>(`[data-field="${CSS.escape(first)}"]`) ??
      document.getElementById(first.replace(/\./g, "-"));
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
    element
      ?.querySelector<HTMLElement>("input,select,textarea,button")
      ?.focus({ preventScroll: true });
  });
}

/** Asks before leaving a form with unsaved changes (closing the tab or reloading). */
export function useUnsavedChangesWarning(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);
}

/** "Saved. Live on the website now." with a View link (06-admin-module.md, Live update rule). */
export const LIVE_MESSAGE = "Saved. Live on the website now.";

/** ISO -> "2026-10-16T09:30" in India time, for datetime-local inputs ("" when empty). */
export function toIndiaDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const india = new Date(new Date(iso).getTime() + 5.5 * 60 * 60 * 1000);
  return india.toISOString().slice(0, 16);
}

/** A copy of `record` without `key`. */
export function omit<T extends Record<string, unknown>>(record: T, key: string): T {
  return Object.fromEntries(Object.entries(record).filter(([name]) => name !== key)) as T;
}
