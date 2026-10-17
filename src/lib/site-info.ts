import { getTranslations } from "next-intl/server";
import { getSettings, localized } from "@/lib/settings";
import { SETTING_DEFINITIONS } from "@/lib/settings-schema";

// Shop facts for the storefront chrome (header, footer, WhatsApp button), read from Admin >
// Settings through the cached settings, so a change shows on the next page load.

export type SocialNetwork =
  "Instagram" | "Facebook" | "YouTube" | "X" | "Pinterest" | "LinkedIn" | "Threads";

export interface SiteInfo {
  name: string;
  tagline: string;
  logoUrl: string;
  logoFullUrl: string;
  whatsappNumber: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  supportHours: string | null;
  social: { label: SocialNetwork; href: string }[];
  /** Admin > Settings > Blog: show Blog in the menu and footer. */
  showBlog: boolean;
  /** Admin > Settings > Legal, shown in the footer when filled. */
  legal: {
    address: string | null;
    gstin: string | null;
    grievance: { name: string | null; email: string | null; phone: string | null };
  };
}

export async function getSiteInfo(locale: string): Promise<SiteInfo> {
  const [settings, t] = await Promise.all([
    getSettings(),
    getTranslations({ locale, namespace: "brand" }),
  ]);
  // The default name has a Hindi spelling in the messages; a name the owners changed is shown as typed.
  const name =
    settings["site.name"] === SETTING_DEFINITIONS["site.name"].default
      ? t("name")
      : settings["site.name"];
  // Footer icons appear for every network that has a link in Settings > Social, in this order.
  const networks = [
    ["Instagram", "social.instagram"],
    ["Facebook", "social.facebook"],
    ["YouTube", "social.youtube"],
    ["X", "social.x"],
    ["Pinterest", "social.pinterest"],
    ["LinkedIn", "social.linkedin"],
    ["Threads", "social.threads"],
  ] as const;
  const social: SiteInfo["social"] = networks.flatMap(([label, key]) => {
    const href = settings[key];
    return href ? [{ label, href }] : [];
  });

  return {
    name,
    tagline: localized(settings["site.tagline"], locale),
    logoUrl: settings["site.logoUrl"] ?? "/brand/logo-emblem.webp",
    logoFullUrl: settings["site.logoFullUrl"] ?? "/brand/logo-full.webp",
    whatsappNumber: settings["site.whatsappNumber"],
    phone: settings["site.phone"],
    email: settings["site.email"],
    city: settings["site.city"],
    supportHours: settings["site.supportHours"],
    social,
    showBlog: settings["blog.showInMenu"],
    legal: {
      address: settings["legal.address"],
      gstin: settings["legal.gstin"],
      grievance: {
        name: settings["legal.grievanceName"],
        email: settings["legal.grievanceEmail"],
        phone: settings["legal.grievancePhone"],
      },
    },
  };
}
