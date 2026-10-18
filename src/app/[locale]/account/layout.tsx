import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AccountNav } from "@/components/account/account-nav";
import { ClientMessages } from "@/i18n/client-messages";
import { requireUserPage } from "@/lib/session";

// Reads the session on every request; never prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, "/account");
  const t = await getTranslations("account");

  return (
    <ClientMessages namespaces={["account", "auth", "orders", "custom", "reviews"]}>
      <div className="container grid grid-cols-1 gap-6 py-8 md:grid-cols-[14rem_1fr] md:gap-10 md:py-12">
        {/* min-w-0: lets the account menu scroll sideways on phones instead of widening the page. */}
        <aside className="min-w-0">
          <h1 className="mb-1 text-2xl text-secondary md:text-3xl">{t("title")}</h1>
          <p className="mb-5 truncate text-sm text-muted-foreground">
            {t("signedInAs")} <span className="font-medium text-foreground">{user.email}</span>
          </p>
          <AccountNav isAdmin={user.role === "ADMIN"} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </ClientMessages>
  );
}
