import { describe, expect, it } from "vitest";
import {
  OWNER_KEYS,
  SETTING_DEFINITIONS,
  SETTING_KEYS,
  isSampleValue,
  parseSetting,
} from "@/lib/settings-schema";

describe("settings schema", () => {
  it("every default satisfies its own schema", () => {
    for (const key of SETTING_KEYS) {
      expect(
        () => SETTING_DEFINITIONS[key].schema.parse(SETTING_DEFINITIONS[key].default),
        key,
      ).not.toThrow();
    }
  });

  it("keeps every key the admin Settings tabs need (06-admin-module.md)", () => {
    for (const key of [
      "site.logoUrl",
      "site.whatsappNumber",
      "shipping.bihar",
      "shipping.restOfIndia",
      "shipping.international",
      "shipping.countries",
      "shipping.customsNote",
      "painting.defaultDispatchDays",
      "custom.defaultAdvancePercent",
      "about.story",
      "certificate.artistNames",
      "policy.returns",
      "notify.adminEmails",
      "seo.defaultTitle",
    ]) {
      expect(SETTING_KEYS).toContain(key);
    }
    for (const key of OWNER_KEYS) expect(SETTING_KEYS).toContain(key);
  });

  it("keeps money as non-negative integer paise", () => {
    expect(() => parseSetting("shipping.bihar", 150.5)).toThrow();
    expect(() => parseSetting("shipping.bihar", -1)).toThrow();
    expect(parseSetting("shipping.bihar", 15_000)).toBe(15_000);
  });

  it("accepts https links or site paths for images, nothing else", () => {
    expect(parseSetting("site.logoUrl", "/brand/logo-emblem.webp")).toBe("/brand/logo-emblem.webp");
    expect(() => parseSetting("site.logoUrl", "https://res.cloudinary.com/x/a.webp")).not.toThrow();
    expect(() => parseSetting("site.logoUrl", "http://example.com/a.png")).toThrow();
    expect(() => parseSetting("site.logoUrl", "javascript:alert(1)")).toThrow();
    expect(() => parseSetting("social.instagram", "/insta")).toThrow();
  });

  it("validates phone numbers, country codes and the advance percent", () => {
    expect(() => parseSetting("site.whatsappNumber", "+91 98765 43210")).not.toThrow();
    expect(() => parseSetting("site.whatsappNumber", "call me")).toThrow();
    expect(() => parseSetting("shipping.countries", ["US", "GB"])).not.toThrow();
    expect(() => parseSetting("shipping.countries", ["usa"])).toThrow();
    expect(() => parseSetting("custom.defaultAdvancePercent", 120)).toThrow();
  });

  it("detects seeded sample text in plain and bilingual values", () => {
    expect(isSampleValue(SETTING_DEFINITIONS["about.story"].default)).toBe(true);
    expect(isSampleValue({ en: "Our real story", hi: "" })).toBe(false);
    expect(isSampleValue("[Sample] Artist names")).toBe(true);
  });
});
