"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { PROFILE_UPDATED_EVENT } from "@/components/account/viewer-provider";
import { applyFieldErrors, useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/client-api";
import { profileSchema } from "@/lib/validations/auth";

type Values = z.input<typeof profileSchema>;

export function ProfileForm({ email, initial }: { email: string; initial: Values }) {
  const t = useTranslations();
  const { text, apiError } = useErrorText();
  const [status, setStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values, unknown, z.output<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: initial,
  });

  async function onSubmit(values: z.output<typeof profileSchema>) {
    setStatus(null);
    const result = await apiRequest<{ name: string; phone: string | null }>(
      "/api/account/profile",
      "PATCH",
      values,
    );
    if (!result.ok) {
      applyFieldErrors(setError, result.error);
      return setStatus({ tone: "error", text: apiError(result.error) });
    }
    reset({ name: result.data.name, phone: result.data.phone ?? "" });
    // The header shows the first name: refresh it.
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    setStatus({ tone: "success", text: t("account.saved") });
  }

  const nameError = text(errors.name?.message);
  const phoneError = text(errors.phone?.message);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-md space-y-5">
      {status ? <FormAlert tone={status.tone}>{status.text}</FormAlert> : null}
      <FormField id="email" label={t("auth.email")} hint={t("account.emailFixed")}>
        <Input id="email" value={email} readOnly disabled aria-describedby="email-hint" />
      </FormField>
      <FormField id="name" label={t("auth.name")} error={nameError}>
        <Input
          id="name"
          autoComplete="name"
          aria-invalid={Boolean(nameError)}
          aria-describedby={describedBy("name", nameError)}
          {...register("name")}
        />
      </FormField>
      <FormField id="phone" label={t("auth.phone")} error={phoneError} hint={t("auth.phoneHint")}>
        <Input
          id="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          aria-invalid={Boolean(phoneError)}
          aria-describedby={describedBy("phone", phoneError, t("auth.phoneHint"))}
          {...register("phone")}
        />
      </FormField>
      <Button type="submit" disabled={isSubmitting || !isDirty}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {isSubmitting ? t("auth.saving") : t("account.save")}
      </Button>
    </form>
  );
}
