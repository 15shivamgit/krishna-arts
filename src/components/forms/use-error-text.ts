"use client";

import { useTranslations } from "next-intl";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ApiErrorInfo } from "@/lib/client-api";

/**
 * Validation messages are i18n keys ("validation.*", see lib/validations/common.ts). `text` turns a
 * key into the visitor's language (unknown strings pass through); `apiError` picks the message
 * for an API error by its code.
 */
export function useErrorText() {
  const t = useTranslations();

  function text(key: string | undefined): string | undefined {
    if (!key) return undefined;
    return t.has(key) ? t(key) : key;
  }

  function apiError(error: ApiErrorInfo): string {
    if (error.code === "RATE_LIMITED") return t("errors.rateLimited");
    if (error.code === "NETWORK_ERROR") return t("errors.network");
    if (error.code === "UNAUTHENTICATED") return t("errors.login");
    if (error.fields?._) return text(error.fields._) ?? t("errors.generic");
    if (error.code === "VALIDATION_ERROR" || error.fields) return t("errors.fixFields");
    return t("errors.generic");
  }

  return { text, apiError };
}

/** Puts server field errors (e.g. "email already taken") under the matching inputs. */
export function applyFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  error: ApiErrorInfo,
): void {
  for (const [field, message] of Object.entries(error.fields ?? {})) {
    if (field !== "_") setError(field as Path<T>, { type: "server", message });
  }
}
