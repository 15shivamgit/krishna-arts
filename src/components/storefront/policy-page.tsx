import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSettings, localized } from "@/lib/settings";
import { pageMetadata } from "@/lib/seo";

// Shipping, Returns, Privacy and Terms (07-pages.md): text from Admin > Settings > Policies.
// Hindi is optional; when it is empty the English text is shown with a short note.

export type PolicyKey = "shipping" | "returns" | "privacy" | "terms";

const PATHS: Record<PolicyKey, string> = {
  shipping: "/shipping-policy",
  returns: "/returns-policy",
  privacy: "/privacy-policy",
  terms: "/terms",
};

export async function policyMetadata(locale: string, key: PolicyKey): Promise<Metadata> {
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: "policies" }),
    getSettings(),
  ]);
  const text = localized(settings[`policy.${key}`], locale).replace(/\s+/g, " ").trim();
  return pageMetadata({
    locale,
    path: PATHS[key],
    title: t(key),
    description: text.length > 160 ? `${text.slice(0, 157)}…` : text,
  });
}

export async function PolicyPage({ locale, policy }: { locale: string; policy: PolicyKey }) {
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations("policies"), getSettings()]);
  const value = settings[`policy.${policy}`];
  const hindi = locale === "hi" && value.hi.trim() !== "";
  const text = hindi ? value.hi : value.en;

  return (
    <article className="container max-w-3xl py-10 md:py-14">
      <h1 className="text-secondary">{t(policy)}</h1>
      <span aria-hidden className="mt-3 block h-0.5 w-14 bg-brand" />
      {locale === "hi" && !hindi ? (
        <p className="mt-4 text-sm text-muted-foreground" lang="hi">
          {t("englishOnly")}
        </p>
      ) : null}
      <div className="mt-6 space-y-4 leading-relaxed" lang={hindi ? "hi" : "en"}>
        {text.split(/\n{2,}/).map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </div>
      <p className="mt-10 border-t border-border pt-6 text-sm">
        <Link
          href="/contact"
          prefetch={false}
          className="font-medium text-accent underline-offset-4 hover:underline"
        >
          {t("questions")} →
        </Link>
      </p>
    </article>
  );
}
