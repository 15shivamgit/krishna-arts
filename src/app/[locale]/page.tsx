import { BadgeCheck, CreditCard, Package, Paintbrush } from "lucide-react";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SetupStatus } from "@/components/home/setup-status";
import { Reveal } from "@/components/motion/reveal";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// Phase 1 home: hero, trust row and the setup check. The full home page is built in Phase 6.
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");

  const trust = [
    { icon: Paintbrush, label: t("trustHandmade") },
    { icon: BadgeCheck, label: t("trustCertificate") },
    { icon: Package, label: t("trustPacking") },
    { icon: CreditCard, label: t("trustPayment") },
  ];

  return (
    <>
      <section className="container grid items-center gap-10 py-10 md:grid-cols-2 md:py-16">
        <div className="animate-fade-up text-center md:text-left">
          <h1 className="gold-sheen inline-block text-secondary">{t("heroTitle")}</h1>
          <p className="mx-auto mt-4 max-w-md text-lg text-muted-foreground md:mx-0">
            {t("heroText")}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row md:justify-start">
            <Link href="/shop" className={cn(buttonVariants({ size: "lg" }))}>
              {t("shopNow")}
            </Link>
            <Link
              href="/custom-order"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            >
              {t("customOrder")}
            </Link>
          </div>
        </div>
        {/* Cream plate behind the logo in dark mode so its maroon lettering stays readable. */}
        <div className="mx-auto rounded-card bg-logo-plate p-0 dark:p-6">
          <Image
            src={siteConfig.logo.full}
            alt=""
            width={380}
            height={480}
            priority
            sizes="(min-width: 768px) 380px, 70vw"
            className="h-auto w-[70vw] max-w-[380px] animate-fade-in"
          />
        </div>
      </section>

      <section className="border-y border-border bg-surface-muted/60">
        <ul className="container grid grid-cols-2 gap-4 py-8 md:grid-cols-4">
          {trust.map((item, index) => (
            <Reveal
              as="li"
              key={item.label}
              delay={index * 80}
              className="flex flex-col items-center gap-2 text-center"
            >
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface text-primary shadow-sm">
                <item.icon className="size-6" strokeWidth={1.5} aria-hidden />
              </span>
              <span className="text-sm font-medium">{item.label}</span>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="container py-12">
        <Reveal>
          <SetupStatus />
        </Reveal>
      </section>
    </>
  );
}
