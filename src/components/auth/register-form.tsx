"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { PasswordInput } from "@/components/auth/password-input";
import { resolvePostLoginPath } from "@/components/auth/post-login";
import { applyFieldErrors, useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/client-api";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";

export function RegisterForm({ callbackUrl }: { callbackUrl: string | null }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const { text, apiError } = useErrorText();
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(values: RegisterInput) {
    setFormError(null);
    // Send what the person typed; the server normalizes the phone number again.
    const result = await apiRequest<{ id: string }>(
      `/api/auth/register?locale=${locale}`,
      "POST",
      values,
    );
    if (!result.ok) {
      applyFieldErrors(setError, result.error);
      setFormError(apiError(result.error));
      return;
    }
    setDone(true);
    const login = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });
    if (!login || login.error) {
      window.location.assign(locale === "hi" ? "/hi/login" : "/login");
      return;
    }
    window.location.assign(await resolvePostLoginPath(callbackUrl, locale));
  }

  const fields = {
    name: text(errors.name?.message),
    email: text(errors.email?.message),
    phone: text(errors.phone?.message),
    password: text(errors.password?.message),
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      {done ? <FormAlert tone="success">{t("registered")}</FormAlert> : null}

      <FormField id="name" label={t("name")} error={fields.name}>
        <Input
          id="name"
          autoComplete="name"
          aria-invalid={Boolean(fields.name)}
          aria-describedby={describedBy("name", fields.name)}
          {...register("name")}
        />
      </FormField>

      <FormField id="email" label={t("email")} error={fields.email}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          aria-invalid={Boolean(fields.email)}
          aria-describedby={describedBy("email", fields.email)}
          {...register("email")}
        />
      </FormField>

      <FormField id="phone" label={t("phone")} error={fields.phone} hint={t("phoneHint")}>
        <Input
          id="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          aria-invalid={Boolean(fields.phone)}
          aria-describedby={describedBy("phone", fields.phone, t("phoneHint"))}
          {...register("phone")}
        />
      </FormField>

      <FormField id="password" label={t("password")} error={fields.password} hint={t("resetText")}>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          aria-invalid={Boolean(fields.password)}
          aria-describedby={describedBy("password", fields.password, t("resetText"))}
          {...register("password")}
        />
      </FormField>

      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting || done}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {isSubmitting ? t("registering") : t("registerButton")}
      </Button>
    </form>
  );
}
