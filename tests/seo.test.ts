import { describe, expect, it } from "vitest";
import { jsonLdHtml, localePath, sharingImage } from "@/lib/seo";
import { parseSetting } from "@/lib/settings-schema";

// Phase 10 SEO helpers: language paths, link-preview images, safe structured data, and the SEO
// settings that became English + Hindi.

describe("seo helpers", () => {
  it("builds the path for each language", () => {
    expect(localePath("en", "/")).toBe("/");
    expect(localePath("hi", "/")).toBe("/hi");
    expect(localePath("en", "/shop/radha")).toBe("/shop/radha");
    expect(localePath("hi", "/shop/radha")).toBe("/hi/shop/radha");
  });

  it("crops Cloudinary photos to a 1200 × 630 JPEG for link previews", () => {
    const image = sharingImage(
      "https://res.cloudinary.com/demo/image/upload/v1/krishna-arts/media/a.webp",
      "Radha Krishna",
    );
    expect(image).toEqual({
      url: "https://res.cloudinary.com/demo/image/upload/c_fill,g_auto,w_1200,h_630,q_auto,f_jpg/v1/krishna-arts/media/a.webp",
      width: 1200,
      height: 630,
      alt: "Radha Krishna",
    });
    expect(sharingImage("/brand/logo-full.webp").url).toMatch(
      /^https?:\/\/.+\/brand\/logo-full\.webp$/,
    );
  });

  it("structured data cannot close its script tag", () => {
    const html = jsonLdHtml({ name: "</script><script>alert(1)</script>" });
    expect(html).not.toContain("</script>");
    expect(JSON.parse(html)).toEqual({ name: "</script><script>alert(1)</script>" });
  });

  it("keeps an English-only SEO text saved before Hindi was added", () => {
    expect(parseSetting("seo.defaultTitle", "Krishna Arts shop")).toEqual({
      en: "Krishna Arts shop",
      hi: "",
    });
    expect(parseSetting("seo.defaultDescription", { en: "Paintings", hi: "पेंटिंग" })).toEqual({
      en: "Paintings",
      hi: "पेंटिंग",
    });
  });
});
