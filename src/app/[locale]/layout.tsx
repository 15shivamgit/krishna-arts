import type { Metadata, Viewport } from "next";
import { Noto_Sans_Devanagari, Playfair_Display, Poppins } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { siteConfig } from "@/config/site";
import { routing } from "@/i18n/routing";
import "../globals.css";

// Self-hosted by next/font, only the weights in use (docs/specs/09-design.md).
const body = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});
const heading = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-heading",
  display: "swap",
});
// Loaded only on Hindi pages (its variable is applied only there), so English pages stay light.
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  variable: "--font-devanagari",
  display: "swap",
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "brand" });
  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: `${t("name")}: ${t("tagline")}`, template: `%s | ${t("name")}` },
    description: t("tagline"),
    alternates: { languages: { en: "/", hi: "/hi" } },
    openGraph: {
      siteName: t("name"),
      locale: locale === "hi" ? "hi_IN" : "en_IN",
      type: "website",
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fffdf8",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("nav");

  const fonts = [body.variable, heading.variable, locale === "hi" ? devanagari.variable : ""].join(
    " ",
  );

  return (
    // suppressHydrationWarning: next-themes sets the `dark` class before React hydrates.
    <html lang={locale === "hi" ? "hi-IN" : "en-IN"} className={fonts} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        {/* Brand look (light) by default; the visitor's choice is remembered in localStorage. */}
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <NextIntlClientProvider>
            <NavigationProgress />
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
            >
              {t("skipToContent")}
            </a>
            <Header />
            <main id="main" className="flex-1">
              {children}
            </main>
            <Footer />
            <WhatsAppButton number={siteConfig.whatsappNumber} />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
