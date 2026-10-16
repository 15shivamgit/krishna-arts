import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { InvalidResetLink, ResetPasswordForm } from "@/components/auth/reset-password-form";
import { isResetTokenValid } from "@/services/auth";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
};

// Reads the token on every request; never prerendered or cached.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return {
    title: t("resetTitle"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function ResetPasswordPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const { token } = await searchParams;
  // Check early so an expired link shows a friendly page instead of a form that fails on submit.
  const valid = typeof token === "string" && token.length >= 20 && (await isResetTokenValid(token));

  return (
    <AuthCard title={t("resetTitle")} description={valid ? t("resetText") : undefined}>
      {valid && token ? <ResetPasswordForm token={token} /> : <InvalidResetLink />}
    </AuthCard>
  );
}
