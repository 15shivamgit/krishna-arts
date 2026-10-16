import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { bodyFont, headingFont } from "@/app/fonts";
import { AdminShell } from "@/components/admin/admin-shell";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { ThemeProvider } from "@/components/layout/theme-provider";
import en from "@/i18n/messages/en.json";
import { requireAdminPage } from "@/lib/session";
import { getAdminBadges } from "@/services/messages";
import "../globals.css";

// Root layout of the admin panel (English only, outside the locale routing). Every admin page
// renders inside it, so the ADMIN check (role re-read from the database) cannot be skipped by a
// new page. API routes use adminRoute() for the same rule.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Krishna Arts admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdminPage("/admin");
  const badges = await getAdminBadges();

  return (
    <html
      lang="en-IN"
      className={`${bodyFont.variable} ${headingFont.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <NextIntlClientProvider locale="en" messages={en}>
            <NavigationProgress />
            <AdminShell adminName={admin.name ?? admin.email ?? "Admin"} badges={badges}>
              {children}
            </AdminShell>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
