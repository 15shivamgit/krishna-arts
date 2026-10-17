import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CustomOrderForm } from "@/components/custom/custom-order-form";
import { buttonVariants } from "@/components/ui/button";
import { getSettings, localized } from "@/lib/settings";
import { whatsappHref } from "@/lib/whatsapp";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: "custom" }),
    getSettings(),
  ]);
  return pageMetadata({
    locale,
    path: "/custom-order",
    title: t("title"),
    description: localized(settings["custom.intro"], locale),
  });
}

// Custom order (07-pages.md): how it works in 4 steps (typical time and advance from Settings),
// then the form. The page is static; sending asks for a login and keeps what was typed.
export default async function CustomOrderPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tw, settings] = await Promise.all([
    getTranslations("custom"),
    getTranslations("whatsapp"),
    getSettings(),
  ]);
  const steps = [
    { title: t("step1Title"), text: t("step1Text") },
    { title: t("step2Title"), text: t("step2Text") },
    {
      title: t("step3Title"),
      text: t("step3Text", { percent: settings["custom.defaultAdvancePercent"] }),
    },
    { title: t("step4Title"), text: t("step4Text", { days: settings["custom.typicalDays"] }) },
  ];
  const whatsapp = whatsappHref(settings["site.whatsappNumber"], tw("message"));

  return (
    <div className="container py-10 md:py-14">
      <header className="mb-8 max-w-2xl space-y-2">
        <h1 className="text-secondary">{t("title")}</h1>
        <p className="text-muted-foreground">{localized(settings["custom.intro"], locale)}</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[2fr_3fr] [&>*]:min-w-0">
        <aside aria-labelledby="steps-title" className="space-y-5">
          <h2 id="steps-title" className="font-sans text-lg font-semibold">
            {t("stepsTitle")}
          </h2>
          <ol className="space-y-4">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <span className="space-y-0.5">
                  <span className="block font-medium">{step.title}</span>
                  <span className="block text-sm text-muted-foreground">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="rounded-card border border-border bg-surface-muted p-3 text-sm text-muted-foreground">
            {t("returnsNote")}
          </p>
          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              <MessageCircle className="size-4" aria-hidden />
              WhatsApp
            </a>
          ) : null}
        </aside>
        <section
          aria-labelledby="form-title"
          className="rounded-card border border-border bg-surface p-5 md:p-8"
        >
          <h2 id="form-title" className="mb-5 font-sans text-lg font-semibold">
            {t("formTitle")}
          </h2>
          <CustomOrderForm />
        </section>
      </div>
    </div>
  );
}
