import { unstable_cache } from "next/cache";
import { withBuildFallback } from "@/lib/build-phase";
import { CACHE_TAGS } from "@/lib/cache";
import { SETTING_DEFINITIONS, SETTING_KEYS, type SettingKey } from "@/lib/settings-schema";
import { readAllSettings, type AllSettings } from "@/services/settings";

// Cached settings for storefront and server code. Admin saves revalidate the `settings` tag, so a
// changed WhatsApp number or logo shows on the next page load, without a redeploy.

function defaults(): AllSettings {
  return Object.fromEntries(
    SETTING_KEYS.map((key) => [key, SETTING_DEFINITIONS[key].default]),
  ) as unknown as AllSettings;
}

/**
 * Fills keys missing from a cached copy with their defaults. The cache outlives a deploy, so a
 * copy saved before a new setting existed would otherwise hand the page `undefined`.
 */
export function withDefaults(cached: Partial<AllSettings>): AllSettings {
  return { ...defaults(), ...cached };
}

const cachedSettings = unstable_cache(
  async () => withBuildFallback(readAllSettings, defaults()),
  ["site-settings"],
  { tags: [CACHE_TAGS.settings], revalidate: 3600 },
);

export async function getSettings(): Promise<AllSettings> {
  return withDefaults(await cachedSettings());
}

export async function getSetting<K extends SettingKey>(key: K): Promise<AllSettings[K]> {
  return (await getSettings())[key];
}

/** Picks the visitor's language from an { en, hi } pair; empty Hindi falls back to English. */
export function localized(value: { en: string; hi: string }, locale: string): string {
  return locale === "hi" && value.hi.trim() ? value.hi : value.en;
}
