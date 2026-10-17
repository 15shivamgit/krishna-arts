import { getTranslations } from "next-intl/server";
import { CartButton } from "@/components/cart/cart-button";
import { BrandLogo } from "@/components/layout/brand-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { AccountLink, WishlistLink } from "@/components/account/header-account";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SearchBox } from "@/components/layout/search-box";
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
  const hidden = site.showBlog ? [] : ["/blog"];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="container relative flex h-16 items-center gap-2 md:h-20 xl:max-w-[1360px] xl:gap-3">
        <MobileMenu hidden={hidden} />

        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 xl:shrink-0"
          aria-label={site.name}
        >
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

        <nav aria-label={t("nav.menu")} className="ml-auto hidden xl:block">
          <NavLinks hidden={hidden} />
        </nav>

        <SearchBox />

        <div className="ml-auto flex items-center gap-0.5 md:ml-1 lg:ml-0">
          <LanguageSwitch className="hidden sm:inline-flex" />
          {/* On phones the theme switch lives in the drawer to keep the bar uncrowded. */}
          <ThemeToggle className="hidden sm:inline-flex" />
          <WishlistLink className={iconLink} />
          <AccountLink className={`${iconLink} hidden sm:inline-flex`} />
          <CartButton className={iconLink} />
        </div>
      </div>
    </header>
  );
}
