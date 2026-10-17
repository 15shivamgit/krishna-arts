"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { PasswordInput } from "@/components/auth/password-input";
import { resolvePostLoginPath } from "@/components/auth/post-login";
import { useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

export function LoginForm({
  callbackUrl,
  notice,
}: {
  callbackUrl: string | null;
  notice?: string;
}) {
  const t = useTranslations("auth");
  const errorsT = useTranslations("errors");
  const locale = useLocale();
  const { text } = useErrorText();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    const result = await signIn("credentials", { ...values, redirect: false });
    if (result?.error === "RATE_LIMITED") return setFormError(errorsT("rateLimited"));
    if (!result || result.error) return setFormError(t("invalidCredentials"));
    // Full navigation so server components and middleware see the new session cookie.
    window.location.assign(await resolvePostLoginPath(callbackUrl, locale));
  }

  const emailError = text(errors.email?.message);
  const passwordError = text(errors.password?.message);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {notice ? <FormAlert tone="info">{notice}</FormAlert> : null}
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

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

      <FormField id="password" label={t("password")} error={passwordError}>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          aria-invalid={Boolean(passwordError)}
          aria-describedby={describedBy("password", passwordError)}
          {...register("password")}
        />
      </FormField>

      <div className="text-right text-sm">
        <Link href="/forgot-password" className="text-accent underline-offset-4 hover:underline">
          {t("forgotLink")}
        </Link>
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {isSubmitting ? t("loggingIn") : t("loginButton")}
      </Button>
    </form>
  );
}
