"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/client-api";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/validations/auth";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const { text, apiError } = useErrorText();
  const [state, setState] = useState<{ sent: boolean; error: string | null }>({
    sent: false,
    error: null,
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  async function onSubmit(values: ForgotPasswordInput) {
    const result = await apiRequest("/api/auth/forgot-password", "POST", {
      email: values.email,
      locale: locale === "hi" ? "hi" : "en",
    });
    setState(
      result.ok ? { sent: true, error: null } : { sent: false, error: apiError(result.error) },
    );
  }

  // Same message whether or not the email has an account.
  if (state.sent) return <FormAlert tone="success">{t("linkSent")}</FormAlert>;

  const emailError = text(errors.email?.message);
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      <FormField id="email" label={t("email")} error={emailError}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          aria-invalid={Boolean(emailError)}
          aria-describedby={describedBy("email", emailError)}
          {...register("email")}
        />
      </FormField>
      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {isSubmitting ? t("sending") : t("sendLink")}
      </Button>
    </form>
  );
}
