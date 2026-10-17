import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { ClientMessages } from "@/i18n/client-messages";

// Message groups this page's forms use in the browser (src/i18n/client-messages.tsx).
export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  return (
    <ClientMessages namespaces={["checkout", "policies", "account", "auth"]}>
      {children}
    </ClientMessages>
  );
}
