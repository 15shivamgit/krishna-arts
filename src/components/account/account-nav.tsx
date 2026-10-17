"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import NextLink from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/account", key: "profile" },
  { href: "/account/orders", key: "orders" },
  { href: "/account/wishlist", key: "wishlist" },
  { href: "/account/custom-requests", key: "customRequests" },
  { href: "/account/addresses", key: "addresses" },
  { href: "/account/password", key: "password" },
] as const;

const itemClass =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-btn px-4 text-sm font-medium";

export function AccountNav({ isAdmin }: { isAdmin: boolean }) {
  const t = useTranslations("account");
  const locale = useLocale();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("title")}
      className="flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible"
    >
      {LINKS.map((link) => {
        const active =
          link.href === "/account" ? pathname === "/account" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              itemClass,
              active
                ? "bg-surface-muted text-secondary"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
            )}
          >
            {t(link.key)}
          </Link>
        );
      })}
      {isAdmin ? (
        // The admin panel is English only and outside the locale routing: next/link, not the
        // locale-aware Link (which would add /hi).
        <NextLink href="/admin" className={cn(itemClass, "text-primary hover:bg-surface-muted")}>
          {t("admin")}
        </NextLink>
      ) : null}
      <button
        type="button"
        className={cn(
          itemClass,
          "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
        )}
        onClick={() => void signOut({ callbackUrl: locale === "hi" ? "/hi" : "/" })}
      >
        <LogOut className="size-4" strokeWidth={1.5} aria-hidden />
        {t("logout")}
      </button>
    </nav>
  );
}
