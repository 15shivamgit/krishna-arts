import { getTranslations } from "next-intl/server";
import { CartButton } from "@/components/cart/cart-button";
import { BrandLogo } from "@/components/layout/brand-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { AccountLink, WishlistLink } from "@/components/account/header-account";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SearchBox } from "@/components/layout/search-box";
import { NavLinks } from "@/components/layout/nav-links";
import { ShopMenu, type MenuCategory } from "@/components/layout/shop-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Link } from "@/i18n/navigation";
import type { SiteInfo } from "@/lib/site-info";

const iconLink =
  "inline-flex size-11 items-center justify-center rounded-btn text-foreground transition-colors duration-micro ease-smooth hover:bg-surface-muted hover:text-primary";

// Server component: only the menus, search and icons hydrate. Two rows from 1024 px, like large
// art shops: logo, a wide search and the icons; below them a maroon menu row with the Shop menu
// (themes and price ranges). Phones keep one row and the drawer.
// The logo image says "KRISHNA ART"; the brand name is set in text beside it (OPEN-QUESTIONS #1).
// Name and logo come from Admin > Settings.
export async function Header({
  site,
  categories,
}: {
  site: SiteInfo;
  categories: readonly MenuCategory[];
}) {
  const t = await getTranslations();
  const hidden = site.showBlog ? [] : ["/blog"];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="container relative flex h-16 items-center gap-2 md:h-20 lg:gap-6 xl:max-w-[1360px]">
        <MobileMenu hidden={hidden} categories={categories} />

        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 lg:shrink-0"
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

        <SearchBox />

        {/* Below 1024 px the search icon (ml-auto) pushes it and these icons to the right. */}
        <div className="flex items-center gap-0.5">
          <LanguageSwitch className="hidden sm:inline-flex" />
          {/* On phones the theme switch lives in the drawer to keep the bar uncrowded. */}
          <ThemeToggle className="hidden sm:inline-flex" />
          <WishlistLink className={iconLink} />
          <AccountLink className={`${iconLink} hidden sm:inline-flex`} />
          <CartButton className={iconLink} />
        </div>
      </div>

      <nav aria-label={t("nav.menu")} className="hidden bg-footer text-footer-foreground lg:block">
        <div className="container flex h-12 items-center gap-1 xl:max-w-[1360px]">
          <ShopMenu categories={categories} />
          {/* The logo links home and Shop is the menu above, so neither repeats here. */}
          <NavLinks hidden={["/", "/shop", ...hidden]} />
        </div>
      </nav>
    </header>
  );
}
