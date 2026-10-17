import { ZodError } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { AppError, type FieldErrors } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import {
  SETTING_DEFINITIONS,
  SETTING_KEYS,
  type SettingKey,
  type SettingValue,
} from "@/lib/settings-schema";
import { cleanupImages } from "@/services/images";

// Key-value settings (Kratavo ADR-011). Values missing from the table fall back to the defaults in
// settings-schema.ts, so a fresh database behaves like a seeded one.

export type AllSettings = { [K in SettingKey]: SettingValue<K> };

/** Reads every setting, filling gaps with defaults. An invalid stored value falls back too. */
export async function readAllSettings(): Promise<AllSettings> {
  const rows = await getPrisma().setting.findMany();
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const result = {} as Record<SettingKey, unknown>;
  for (const key of SETTING_KEYS) {
    const definition = SETTING_DEFINITIONS[key];
    const candidate = stored.has(key) ? stored.get(key) : definition.default;
    const parsed = definition.schema.safeParse(candidate);
    result[key] = parsed.success ? parsed.data : definition.default;
  }
  return result as AllSettings;
}

/** Validates a partial update: each key against its own schema. Unknown keys are refused. */
export function validateSettingsUpdate(updates: Record<string, unknown>): Partial<AllSettings> {
  const fields: FieldErrors = {};
  const clean: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(updates)) {
    if (!(key in SETTING_DEFINITIONS)) {
      fields[key] = "Unknown setting.";
      continue;
    }
    try {
      clean[key] = SETTING_DEFINITIONS[key as SettingKey].schema.parse(value);
    } catch (error) {
      if (!(error instanceof ZodError)) throw error;
      // "home.trustChips.0.en" style paths so the form can point at the exact input.
      for (const issue of error.issues) {
        const path = [key, ...issue.path].join(".");
        fields[path] ??=
          issue.message === "validation.invalid" ? "Check this value." : issue.message;
      }
    }
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError("VALIDATION_ERROR", "Please check the highlighted fields.", { fields });
  }
  return clean as Partial<AllSettings>;
}

/** Image URLs held in a setting value (string, list, or nothing). */
function imageUrlsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  return [];
}

const IMAGE_KEYS: readonly SettingKey[] = [
  "site.logoUrl",
  "site.logoFullUrl",
  "site.faviconUrl",
  "home.artistsImageUrl",
  "about.photos",
  "certificate.signatureUrl",
  "seo.ogImageUrl",
];

export async function updateSettings(updates: Record<string, unknown>): Promise<AllSettings> {
  const clean = validateSettingsUpdate(updates);
  const before = await readAllSettings();

  const prisma = getPrisma();
  await prisma.$transaction(
    Object.entries(clean).map(([key, value]) =>
      prisma.setting.upsert({
        where: { key },
        update: { value: value as Prisma.InputJsonValue },
        create: { key, value: value as Prisma.InputJsonValue },
      }),
    ),
  );

  const after = await readAllSettings();
  const replaced = IMAGE_KEYS.filter((key) => key in clean).flatMap((key) => {
    const kept = new Set(imageUrlsOf(after[key]));
    return imageUrlsOf(before[key]).filter((url) => !kept.has(url));
  });
  await cleanupImages(replaced);
  return after;
}
