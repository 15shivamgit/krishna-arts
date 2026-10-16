import type { Metadata, Viewport } from "next";
import {
  bodyFont as body,
  devanagariFont as devanagari,
  headingFont as heading,
} from "@/app/fonts";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart/cart-provider";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { siteConfig } from "@/config/site";
import { routing } from "@/i18n/routing";
import { getSiteInfo } from "@/lib/site-info";
import "../globals.css";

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
  const [t, tw, site] = await Promise.all([
    getTranslations("nav"),
    getTranslations("whatsapp"),
    getSiteInfo(locale),
  ]);

  const fonts = [body.variable, heading.variable, locale === "hi" ? devanagari.variable : ""].join(
    " ",
  );

  return (
    // suppressHydrationWarning: next-themes sets the `dark` class before React hydrates.
    <html lang={locale === "hi" ? "hi-IN" : "en-IN"} className={fonts} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        {/* Images fade in once loaded (StoreImage); without JavaScript they must show at once. */}
        <noscript>
          <style>{"img{opacity:1!important}"}</style>
        </noscript>
        {/* Brand look (light) by default; the visitor's choice is remembered in localStorage. */}
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <NextIntlClientProvider>
            <CartProvider>
              <NavigationProgress />
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
              >
                {t("skipToContent")}
              </a>
              <Header site={site} />
              <main id="main" className="flex-1">
                {children}
              </main>
              <Footer site={site} />
              <WhatsAppButton
                number={site.whatsappNumber}
                message={tw("message")}
                label={tw("label")}
              />
            </CartProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
