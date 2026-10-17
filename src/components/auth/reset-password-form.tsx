"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { PasswordInput } from "@/components/auth/password-input";
import { applyFieldErrors, useErrorText } from "@/components/forms/use-error-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Link } from "@/i18n/navigation";
import { apiRequest } from "@/lib/client-api";
import { resetPasswordSchema, type ResetPasswordInput } from "@/lib/validations/auth";

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const { text, apiError } = useErrorText();
  const [state, setState] = useState<"form" | "done" | "invalid">("form");
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token },
  });

  async function onSubmit(values: ResetPasswordInput) {
    setFormError(null);
    const result = await apiRequest("/api/auth/reset-password", "POST", values);
    if (result.ok) return setState("done");
    if (result.error.fields?.token) return setState("invalid");
    applyFieldErrors(setError, result.error);
    setFormError(apiError(result.error));
  }

  if (state === "done") {
    return (
      <div className="space-y-5">
        <FormAlert tone="success">{t("resetDone")}</FormAlert>
        <Link href="/login" className={buttonVariants({ className: "w-full", size: "lg" })}>
          {t("loginLink")}
        </Link>
      </div>
    );
  }
  if (state === "invalid") return <InvalidResetLink />;

  const passwordError = text(errors.password?.message);
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <input type="hidden" {...register("token")} />
      <FormField id="password" label={t("newPassword")} error={passwordError}>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          aria-invalid={Boolean(passwordError)}
          aria-describedby={describedBy("password", passwordError)}
          {...register("password")}
        />
      </FormField>
      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {isSubmitting ? t("saving") : t("resetButton")}
      </Button>
    </form>
  );
}

export function InvalidResetLink() {
  const t = useTranslations("auth");
  return (
    <div className="space-y-5">
      <FormAlert tone="error">{t("resetInvalid")}</FormAlert>
      <Link
        href="/forgot-password"
        className={buttonVariants({ variant: "outline", className: "w-full" })}
      >
        {t("requestNewLink")}
      </Link>
    </div>
  );
}
