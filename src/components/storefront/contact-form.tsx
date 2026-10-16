"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { applyFieldErrors, useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/client-api";
import {
  contactSchema,
  type ContactFormValues,
  type ContactInput,
} from "@/lib/validations/contact";

export function ContactForm() {
  const t = useTranslations("contact");
  const { text, apiError } = useErrorText();
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues, unknown, ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", phone: "", message: "", website: "" },
  });

  async function onSubmit(values: ContactInput) {
    setResult(null);
    const response = await apiRequest("/api/contact", "POST", {
      name: values.name,
      email: values.email,
      phone: values.phone ?? "",
      message: values.message,
      website: values.website ?? "",
    });
    if (response.ok) {
      reset();
      setResult({ tone: "success", text: t("sent") });
      return;
    }
    applyFieldErrors(setError, response.error);
    setResult({ tone: "error", text: apiError(response.error) });
  }

  const field = (name: "name" | "email" | "phone" | "message") => ({
    id: `contact-${name}`,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": describedBy(
      `contact-${name}`,
      errors[name]?.message,
      name === "phone" ? "hint" : undefined,
    ),
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {result ? <FormAlert tone={result.tone}>{result.text}</FormAlert> : null}
      <FormField id="contact-name" label={t("name")} error={text(errors.name?.message)}>
        <Input {...field("name")} autoComplete="name" {...register("name")} />
      </FormField>
      <FormField id="contact-email" label={t("email")} error={text(errors.email?.message)}>
        <Input
          {...field("email")}
          type="email"
          autoComplete="email"
          inputMode="email"
          {...register("email")}
        />
      </FormField>
      <FormField
        id="contact-phone"
        label={t("phone")}
        hint={t("phoneHint")}
        error={text(errors.phone?.message)}
      >
        <Input {...field("phone")} type="tel" autoComplete="tel" {...register("phone")} />
      </FormField>
      <FormField id="contact-message" label={t("message")} error={text(errors.message?.message)}>
        <Textarea {...field("message")} rows={5} maxLength={2000} {...register("message")} />
      </FormField>
      {/* Honeypot: hidden from people, filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {isSubmitting ? t("sending") : t("send")}
      </Button>
    </form>
  );
}
