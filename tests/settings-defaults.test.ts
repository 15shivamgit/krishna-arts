import { describe, expect, it } from "vitest";
import { withDefaults } from "@/lib/settings";
import { parseSetting, SETTING_DEFINITIONS } from "@/lib/settings-schema";

describe("withDefaults", () => {
  it("fills settings missing from an older cached copy and keeps the saved ones", () => {
    const merged = withDefaults({ "site.name": "Krishna Arts Studio" });
    expect(merged["site.name"]).toBe("Krishna Arts Studio");
    expect(merged["home.awards"]).toEqual(SETTING_DEFINITIONS["home.awards"].default);
    expect(merged["header.announcement"]).toEqual({ en: "", hi: "" });
  });
});

describe("home settings added for the redesign", () => {
  it("spotlight takes a painting address or nothing", () => {
    expect(parseSetting("home.spotlightSlug", "maa-durga-on-the-lion")).toBe(
      "maa-durga-on-the-lion",
    );
    expect(parseSetting("home.spotlightSlug", null)).toBeNull();
    expect(() => parseSetting("home.spotlightSlug", "Not a slug!")).toThrow(
      "Choose a painting from the list.",
    );
  });

  it("awards: up to 6 lines of 80 characters", () => {
    const line = { en: "Award", hi: "" };
    expect(parseSetting("home.awards", Array(6).fill(line))).toHaveLength(6);
    expect(() => parseSetting("home.awards", Array(7).fill(line))).toThrow();
    expect(() => parseSetting("home.awards", [{ en: "x".repeat(81), hi: "" }])).toThrow();
  });

  it("announcement link accepts a site path or an https link", () => {
    expect(parseSetting("header.announcementHref", "/shop")).toBe("/shop");
    expect(parseSetting("header.announcementHref", "https://example.com/diwali")).toBe(
      "https://example.com/diwali",
    );
    expect(() => parseSetting("header.announcementHref", "javascript:alert(1)")).toThrow();
  });
});
