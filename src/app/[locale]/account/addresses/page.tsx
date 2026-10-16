import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountSection } from "@/components/account/account-section";
import { AddressBook } from "@/components/account/address-book";
import { requireUserPage } from "@/lib/session";
import { listAddresses } from "@/services/addresses";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("addresses") };
}

export default async function AddressesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, "/account/addresses");
  const t = await getTranslations("account");
  return (
    <AccountSection title={t("addressesTitle")}>
      <AddressBook initial={await listAddresses(user.id)} />
    </AccountSection>
  );
}
