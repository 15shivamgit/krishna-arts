"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { PasswordInput } from "@/components/auth/password-input";
import { applyFieldErrors, useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { apiRequest } from "@/lib/client-api";
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validations/auth";

export function ChangePasswordForm() {
  const t = useTranslations();
  const { text, apiError } = useErrorText();
  const [status, setStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });

  async function onSubmit(values: ChangePasswordInput) {
    setStatus(null);
    const result = await apiRequest("/api/account/change-password", "POST", values);
    if (!result.ok) {
      applyFieldErrors(setError, result.error);
      return setStatus({ tone: "error", text: apiError(result.error) });
    }
    reset({ currentPassword: "", newPassword: "" });
    setStatus({ tone: "success", text: t("account.passwordChanged") });
  }

  const currentError = text(errors.currentPassword?.message);
  const newError = text(errors.newPassword?.message);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-md space-y-5">
      {status ? <FormAlert tone={status.tone}>{status.text}</FormAlert> : null}
      <FormField id="currentPassword" label={t("auth.currentPassword")} error={currentError}>
        <PasswordInput
          id="currentPassword"
          autoComplete="current-password"
          aria-invalid={Boolean(currentError)}
          aria-describedby={describedBy("currentPassword", currentError)}
          {...register("currentPassword")}
        />
      </FormField>
      <FormField
        id="newPassword"
        label={t("auth.newPassword")}
        error={newError}
        hint={t("auth.resetText")}
      >
        <PasswordInput
          id="newPassword"
          autoComplete="new-password"
          aria-invalid={Boolean(newError)}
          aria-describedby={describedBy("newPassword", newError, t("auth.resetText"))}
          {...register("newPassword")}
        />
      </FormField>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {isSubmitting ? t("auth.saving") : t("account.save")}
      </Button>
    </form>
  );
}
