import { ShoppingBag, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BrandLogo } from "@/components/layout/brand-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { NavLinks } from "@/components/layout/nav-links";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Link } from "@/i18n/navigation";
import type { SiteInfo } from "@/lib/site-info";

const iconLink =
  "inline-flex size-11 items-center justify-center rounded-btn text-foreground transition-colors duration-micro ease-smooth hover:bg-surface-muted hover:text-primary";

// Server component: only the menu, active link and language toggle hydrate.
// The logo image says "KRISHNA ART"; the brand name is set in text beside it (OPEN-QUESTIONS #1).
// Name and logo come from Admin > Settings.
export async function Header({ site }: { site: SiteInfo }) {
  const t = await getTranslations();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="container flex h-16 items-center gap-2 md:h-20">
        <MobileMenu />

        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={site.name}>
          <BrandLogo
            src={site.logoUrl}
            width={72}
            height={60}
            priority
            className="h-11 w-auto md:h-14"
          />
          <span className="truncate font-heading text-xl font-semibold text-secondary md:text-2xl">
            {site.name}
          </span>
        </Link>

        <nav aria-label={t("nav.menu")} className="ml-auto hidden md:block">
          <NavLinks />
        </nav>

        <div className="ml-auto flex items-center gap-1 md:ml-2">
          <LanguageSwitch className="hidden sm:inline-flex" />
          {/* On phones the theme switch lives in the drawer to keep the bar uncrowded. */}
          <ThemeToggle className="hidden sm:inline-flex" />
          <Link
            href="/account"
            prefetch={false}
            className={iconLink}
            aria-label={t("nav.account")}
            title={t("nav.account")}
          >
            <UserRound className="size-5" strokeWidth={1.5} aria-hidden />
          </Link>
          <Link
            href="/cart"
            prefetch={false}
            className={iconLink}
            aria-label={t("nav.cart")}
            title={t("nav.cart")}
          >
            <ShoppingBag className="size-5" strokeWidth={1.5} aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}
