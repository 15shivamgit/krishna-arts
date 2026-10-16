import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { bodyFont, headingFont } from "@/app/fonts";
import { AdminLogout } from "@/components/admin/admin-logout";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { siteConfig } from "@/config/site";
import en from "@/i18n/messages/en.json";
import { requireAdminPage } from "@/lib/session";
import "../globals.css";

// Root layout of the admin panel (English only, outside the locale routing). Every admin page
// renders inside it, so the ADMIN check (role re-read from the database) cannot be skipped by a
// new page. API routes use adminRoute() for the same rule. The full shell is built in Phase 4.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Krishna Arts admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdminPage("/admin");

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
            <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur md:px-6">
              <Link href="/admin" className="flex items-center gap-2">
                <Image
                  src={siteConfig.logo.emblem}
                  alt=""
                  width={40}
                  height={34}
                  className="h-8 w-auto"
                />
                <span className="font-heading text-lg font-semibold text-secondary">
                  Krishna Arts admin
                </span>
              </Link>
              <p className="ml-auto hidden truncate text-sm text-muted-foreground sm:block">
                Signed in as{" "}
                <span className="font-medium text-foreground">{admin.name ?? admin.email}</span>
              </p>
              <ThemeToggle className="ml-auto sm:ml-0" />
              <AdminLogout />
            </header>
            <main className="px-4 py-6 md:px-6 md:py-8">{children}</main>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
