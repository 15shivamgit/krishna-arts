import { getTranslations } from "next-intl/server";
import { getSettings, localized } from "@/lib/settings";
import { SETTING_DEFINITIONS } from "@/lib/settings-schema";

// Shop facts for the storefront chrome (header, footer, WhatsApp button), read from Admin >
// Settings through the cached settings, so a change shows on the next page load.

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
  social: { label: "Instagram" | "Facebook" | "YouTube"; href: string }[];
  /** Admin > Settings > Blog: show Blog in the menu and footer. */
  showBlog: boolean;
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
  const social: SiteInfo["social"] = [];
  if (settings["social.instagram"])
    social.push({ label: "Instagram", href: settings["social.instagram"] });
  if (settings["social.facebook"])
    social.push({ label: "Facebook", href: settings["social.facebook"] });
  if (settings["social.youtube"])
    social.push({ label: "YouTube", href: settings["social.youtube"] });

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
  };
}
