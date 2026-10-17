import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountSection } from "@/components/account/account-section";
import { ProfileForm } from "@/components/account/profile-form";
import { ProfilePhoto } from "@/components/account/profile-photo";
import { requireUserPage } from "@/lib/session";
import { getProfile } from "@/services/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("title") };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, "/account");
  const profile = await getProfile(user.id);
  const t = await getTranslations("account");

  return (
    <AccountSection title={t("profileTitle")}>
      <ProfilePhoto name={profile?.name ?? ""} initial={profile?.image ?? null} />
      <ProfileForm
        email={profile?.email ?? ""}
        initial={{ name: profile?.name ?? "", phone: profile?.phone ?? "" }}
      />
    </AccountSection>
  );
}
