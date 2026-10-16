import {
  FolderTree,
  Image as ImageIcon,
  Mail,
  MessageSquareQuote,
  Newspaper,
  Palette,
  Settings,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { getPrisma } from "@/lib/prisma";
import { isSampleValue, OWNER_KEYS } from "@/lib/settings-schema";
import { readAllSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Dashboard" };

const LINKS: { href: string; label: string; help: string; icon: LucideIcon }[] = [
  {
    href: "/admin/paintings/new",
    label: "Add a painting",
    help: "Photos, price and size",
    icon: Palette,
  },
  {
    href: "/admin/paintings",
    label: "All paintings",
    help: "Publish, feature, mark sold",
    icon: Palette,
  },
  {
    href: "/admin/categories",
    label: "Categories",
    help: "Radha Krishna, Peacock ...",
    icon: FolderTree,
  },
  {
    href: "/admin/banners",
    label: "Home banners",
    help: "Big photos on the home page",
    icon: ImageIcon,
  },
  { href: "/admin/media", label: "Media", help: "News, melas, visits", icon: Newspaper },
  {
    href: "/admin/testimonials",
    label: "Testimonials",
    help: "Words from buyers",
    icon: MessageSquareQuote,
  },
  { href: "/admin/messages", label: "Messages", help: "From the Contact page", icon: Mail },
  { href: "/admin/settings", label: "Settings", help: "WhatsApp, shipping, texts", icon: Settings },
];

const SETTING_LABELS: Partial<Record<(typeof OWNER_KEYS)[number], string>> = {
  "site.whatsappNumber": "WhatsApp number",
  "site.phone": "Phone number",
  "site.email": "Email",
  "site.supportHours": "Hours",
  "shipping.bihar": "Shipping charge inside Bihar",
  "shipping.restOfIndia": "Shipping charge for the rest of India",
  "shipping.international": "International shipping charge",
  "home.artistsImageUrl": "Photo of the artists",
  "certificate.artistNames": "Artist names on the certificate",
  "certificate.signatureUrl": "Signature for the certificate",
};

// The full dashboard (sales, orders, charts) is built in Phase 5. Until then this page gives the
// owners shortcuts and the list of things still to fill in.
export default async function AdminHome() {
  const prisma = getPrisma();
  const [settings, available, sold, withoutImage, samples] = await Promise.all([
    readAllSettings(),
    prisma.painting.count({ where: { deletedAt: null, stock: { gt: 0 } } }),
    prisma.painting.count({ where: { deletedAt: null, stock: 0 } }),
    prisma.painting.count({ where: { deletedAt: null, isPublished: true, images: { none: {} } } }),
    prisma.painting.count({ where: { deletedAt: null, titleEn: { contains: "(Sample)" } } }),
  ]);

  // Shipping charges are seeded with placeholder amounts, so they always count as "to confirm".
  const missing = OWNER_KEYS.filter((key) => {
    const value = settings[key];
    return value === null || value === "" || isSampleValue(value) || key.startsWith("shipping.");
  });

  return (
    <>
      <PageHeader title="Dashboard" description="Shortcuts and things still to fill in." />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Paintings available", value: available },
          { label: "Paintings sold", value: sold },
          { label: "Sample paintings to replace", value: samples },
        ].map((card) => (
          <div key={card.label} className="rounded-card border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">{card.label}</p>
            <p className="mt-1 font-heading text-3xl tabular-nums text-secondary">{card.value}</p>
          </div>
        ))}
      </div>

      {missing.length > 0 || withoutImage > 0 ? (
        <section className="mb-6 rounded-card border border-warning bg-surface p-4 md:p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <TriangleAlert className="size-5 text-warning" aria-hidden />
            To fill in before launch
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {missing.map((key) => (
              <li key={key}>
                <Link href="/admin/settings" className="underline underline-offset-2">
                  {SETTING_LABELS[key] ?? key}
                </Link>
                {key.startsWith("shipping.") ? " (placeholder amount, please confirm)" : ""}
              </li>
            ))}
            {withoutImage > 0 ? (
              <li>
                <Link
                  href="/admin/paintings?published=true"
                  className="underline underline-offset-2"
                >
                  {withoutImage} published painting{withoutImage === 1 ? "" : "s"} without a photo
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex min-h-20 items-center gap-3 rounded-card border border-border bg-surface p-4 transition-[transform,box-shadow] duration-standard ease-smooth hover:-translate-y-0.5 hover:shadow-md"
          >
            <link.icon className="size-6 shrink-0 text-secondary" strokeWidth={1.5} aria-hidden />
            <span>
              <span className="block font-medium">{link.label}</span>
              <span className="block text-xs text-muted-foreground">{link.help}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
