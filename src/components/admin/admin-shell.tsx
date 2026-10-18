"use client";

import {
  BookOpen,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  Mail,
  MailPlus,
  Menu,
  MessageSquareQuote,
  Newspaper,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  Settings,
  ShoppingCart,
  Star,
  Store,
  TicketPercent,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AdminLogout } from "@/components/admin/admin-logout";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ToastProvider } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export interface AdminBadges {
  ordersToPack: number;
  newCustomRequests: number;
  unreadMessages: number;
  /** Buyer reviews waiting for approval. */
  pendingReviews: number;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: keyof AdminBadges;
}

// Order from 06-admin-module.md (Layout).
const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart, badge: "ordersToPack" },
  {
    href: "/admin/custom-requests",
    label: "Custom requests",
    icon: Paintbrush,
    badge: "newCustomRequests",
  },
  { href: "/admin/paintings", label: "Paintings", icon: Palette },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
  { href: "/admin/banners", label: "Banners", icon: ImageIcon },
  { href: "/admin/blog", label: "Blog", icon: BookOpen },
  { href: "/admin/media", label: "Media", icon: Newspaper },
  { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote },
  { href: "/admin/reviews", label: "Reviews", icon: Star, badge: "pendingReviews" },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/messages", label: "Messages", icon: Mail, badge: "unreadMessages" },
  { href: "/admin/subscribers", label: "Subscribers", icon: MailPlus },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

const COLLAPSED_KEY = "krishna-arts:admin-sidebar-collapsed";

function CountBadge({ count, collapsed }: { count: number; collapsed?: boolean }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-5 items-center justify-center rounded-full bg-highlight px-1.5 text-xs font-semibold text-highlight-foreground",
        collapsed ? "absolute right-1 top-1 min-w-4 px-1 text-[10px]" : "ml-auto",
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function NavLinks({
  pathname,
  badges,
  onNavigate,
  collapsed = false,
}: {
  pathname: string;
  badges: AdminBadges;
  onNavigate?: () => void;
  /** Icons only (desktop sidebar); the label stays available to screen readers and as a tooltip. */
  collapsed?: boolean;
}) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        const count = item.badge ? badges[item.badge] : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={collapsed ? item.label : undefined}
            className={cn(
              "group relative flex min-h-11 items-center gap-3 rounded-btn px-3 text-sm font-medium transition-[background-color,color] duration-standard ease-smooth",
              collapsed && "justify-center px-0",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "absolute inset-y-2 left-0 w-1 origin-center rounded-full bg-accent transition-transform duration-standard ease-smooth",
                active ? "scale-y-100" : "scale-y-0",
              )}
            />
            <item.icon className="size-5 shrink-0" strokeWidth={1.5} aria-hidden />
            <span className={cn("whitespace-nowrap", collapsed && "sr-only")}>{item.label}</span>
            {count > 0 ? <span className="sr-only">, {count} waiting</span> : null}
            <CountBadge count={count} collapsed={collapsed} />
            {collapsed ? (
              <span
                aria-hidden
                className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 whitespace-nowrap rounded-btn bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground opacity-0 shadow-md transition duration-micro ease-smooth group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
              >
                {item.label}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <Image src="/brand/logo-emblem.webp" alt="" width={40} height={34} className="h-8 w-auto" />
      <span className="font-heading text-lg font-semibold text-secondary">Krishna Arts admin</span>
    </span>
  );
}

export function AdminShell({
  children,
  adminName,
  badges,
}: {
  children: ReactNode;
  adminName: string;
  badges: AdminBadges;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Remembered per browser. Read after mount so the server and first client render match.
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch {
      // Storage blocked: the sidebar simply starts expanded.
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Not remembered, still works for this visit.
      }
      return next;
    });
  }

  const waiting =
    badges.ordersToPack + badges.newCustomRequests + badges.unreadMessages + badges.pendingReviews;

  return (
    <ToastProvider>
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-background/95 px-2 backdrop-blur md:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative lg:hidden"
                aria-label={waiting > 0 ? `Open menu, ${waiting} waiting` : "Open menu"}
              >
                <Menu className="size-5" strokeWidth={1.5} aria-hidden />
                {waiting > 0 ? (
                  <span
                    aria-hidden
                    className="absolute right-2 top-2 size-2.5 rounded-full bg-highlight"
                  />
                ) : null}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="overflow-y-auto">
              <SheetTitle asChild>
                <div>
                  <Brand />
                </div>
              </SheetTitle>
              <SheetDescription className="sr-only">Admin navigation</SheetDescription>
              <NavLinks pathname={pathname} badges={badges} onNavigate={() => setOpen(false)} />
              <Button asChild variant="ghost" className="mt-2 w-full justify-start">
                <Link href="/" target="_blank" rel="noopener">
                  <Store className="size-4" strokeWidth={1.5} aria-hidden />
                  View store
                </Link>
              </Button>
            </SheetContent>
          </Sheet>

          <Link href="/admin" aria-label="Krishna Arts admin dashboard" className="min-w-0">
            <Brand className="[&>span]:hidden sm:[&>span]:inline" />
          </Link>

          <p className="ml-auto hidden min-w-0 truncate text-sm text-muted-foreground md:block">
            Signed in as <span className="font-medium text-foreground">{adminName}</span>
          </p>
          <ThemeToggle className="ml-auto md:ml-0" />
          <AdminLogout />
        </header>

        {/* Desktop: fixed sidebar under the top bar. Below lg: the drawer above. */}
        <aside
          className={cn(
            "fixed bottom-0 left-0 top-14 z-30 hidden flex-col overflow-y-auto border-r border-border bg-surface p-4 transition-[width] duration-standard ease-smooth lg:flex",
            collapsed ? "w-[4.5rem] px-2" : "w-60",
          )}
        >
          <NavLinks pathname={pathname} badges={badges} collapsed={collapsed} />
          <div className="mt-auto flex flex-col gap-1 pt-4">
            <Button
              asChild
              variant="ghost"
              className={cn("w-full", collapsed ? "justify-center px-0" : "justify-start")}
            >
              <Link href="/" target="_blank" rel="noopener" title="View store">
                <Store className="size-4" strokeWidth={1.5} aria-hidden />
                <span className={collapsed ? "sr-only" : undefined}>View store</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn("w-full", collapsed ? "justify-center px-0" : "justify-start")}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" strokeWidth={1.5} aria-hidden />
              ) : (
                <PanelLeftClose className="size-4" strokeWidth={1.5} aria-hidden />
              )}
              <span className={collapsed ? "sr-only" : undefined}>Collapse</span>
            </Button>
          </div>
        </aside>

        <div
          className={cn(
            "transition-[padding] duration-standard ease-smooth",
            collapsed ? "lg:pl-[4.5rem]" : "lg:pl-60",
          )}
        >
          <main className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-8">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
