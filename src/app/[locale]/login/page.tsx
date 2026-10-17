import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { Link } from "@/i18n/navigation";
import { safeRedirectPath } from "@/lib/redirect";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string; denied?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("loginTitle"), robots: { index: false, follow: false } };
}

export default async function LoginPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const query = await searchParams;
  const callbackUrl = query.callbackUrl ? safeRedirectPath(query.callbackUrl) : null;
  const registerHref = callbackUrl
    ? { pathname: "/register", query: { callbackUrl } }
    : "/register";

  return (
    <AuthCard
      title={t("loginTitle")}
      description={t("loginText")}
      footer={
        <>
          {t("noAccount")}{" "}
          <Link
            href={registerHref}
            className="font-medium text-accent underline-offset-4 hover:underline"
          >
            {t("createAccount")}
          </Link>
        </>
      }
    >
      <LoginForm
        callbackUrl={callbackUrl}
        notice={query.denied === "admin" ? t("adminDenied") : undefined}
      />
    </AuthCard>
  );
}
