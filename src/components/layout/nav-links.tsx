"use client";

import { useTranslations } from "next-intl";
import { mainNav } from "@/config/site";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Main menu links: the header's maroon menu row, or the mobile drawer (`vertical`). */
export function NavLinks({
  vertical = false,
  onNavigate,
  hidden = [],
}: {
  vertical?: boolean;
  onNavigate?: () => void;
  /** Links switched off in Admin > Settings (e.g. "/blog"). */
  hidden?: readonly string[];
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <ul className={cn(vertical ? "flex flex-col gap-1" : "flex items-center gap-1")}>
      {mainNav
        .filter((item) => !hidden.includes(item.href))
        .map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={item.prefetch}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-11 items-center whitespace-nowrap rounded-btn px-3 text-[0.95rem] font-medium transition-colors duration-micro ease-smooth",
                  vertical
                    ? cn(
                        "w-full text-lg",
                        active ? "text-secondary" : "text-foreground hover:text-primary",
                      )
                    : "text-footer-foreground hover:bg-white/10",
                )}
              >
                {t(item.key)}
                {/* Gold underline that grows in for the active page (transform only). */}
                {!vertical ? (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-3 bottom-1.5 h-0.5 origin-left rounded-full bg-brand transition-transform duration-standard ease-smooth",
                      active ? "scale-x-100" : "scale-x-0",
                    )}
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
    </ul>
  );
}
