import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { RegisterForm } from "@/components/auth/register-form";
import { Link } from "@/i18n/navigation";
import { safeRedirectPath } from "@/lib/redirect";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("registerTitle"), robots: { index: false, follow: false } };
}

export default async function RegisterPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const query = await searchParams;
  const callbackUrl = query.callbackUrl ? safeRedirectPath(query.callbackUrl) : null;
  const loginHref = callbackUrl ? { pathname: "/login", query: { callbackUrl } } : "/login";

  return (
    <AuthCard
      title={t("registerTitle")}
      description={t("registerText")}
      footer={
        <>
          {t("haveAccount")}{" "}
          <Link
            href={loginHref}
            className="font-medium text-accent underline-offset-4 hover:underline"
          >
            {t("loginLink")}
          </Link>
        </>
      }
    >
      <RegisterForm callbackUrl={callbackUrl} />
    </AuthCard>
  );
}
