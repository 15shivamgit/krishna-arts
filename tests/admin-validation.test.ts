import { describe, expect, it } from "vitest";
import { fitWithin } from "@/components/admin/cloudinary-upload";
import { rupeesToPaise } from "@/lib/money";
import { isManagedPublicId, publicIdFromUrl, signParams } from "@/lib/cloudinary";
import {
  bannerInputSchema,
  categoryInputSchema,
  mediaInputSchema,
  testimonialInputSchema,
} from "@/lib/validations/content";
import { paintingInputSchema, paintingStockSchema } from "@/lib/validations/painting";
import { youtubeId } from "@/lib/youtube";
import { removedUrls } from "@/services/images";
import { validateSettingsUpdate } from "@/services/settings";

const painting = {
  titleEn: "Radha Krishna",
  categoryId: "cat1",
  price: 1_850_000,
  stock: 1,
  widthCm: 45.66,
  heightCm: 61,
  material: "Gold foil on canvas",
  dispatchDays: 3,
  images: [{ url: "https://res.cloudinary.com/demo/image/upload/v1/krishna-arts/media/a.jpg" }],
};

function issues(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  // First message per field, as the forms and the API show it.
  const fields: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) fields[issue.path.join(".")] ??= issue.message;
  return fields;
}

describe("painting input", () => {
  it("accepts a complete painting and rounds sizes to 1 decimal", () => {
    const parsed = paintingInputSchema.parse(painting);
    expect(parsed.widthCm).toBe(45.7);
    expect(parsed.isPublished).toBe(true);
    expect(parsed.slug).toBe("");
    expect(parsed.images[0]).toMatchObject({ publicId: null, alt: null });
  });

  it("refuses publishing without an image, but allows a hidden draft", () => {
    const published = paintingInputSchema.safeParse({ ...painting, images: [] });
    expect(issues(published).images).toMatch(/at least one image/);
    expect(
      paintingInputSchema.safeParse({ ...painting, images: [], isPublished: false }).success,
    ).toBe(true);
  });

  it("gives plain messages for wrong slug, price and missing fields", () => {
    const result = paintingInputSchema.safeParse({
      ...painting,
      slug: "Radha Krishna!",
      price: 50,
      widthCm: undefined,
      material: "",
    });
    const fields = issues(result);
    expect(fields.slug).toMatch(/lowercase letters/);
    expect(fields.price).toMatch(/at least ₹1/);
    expect(fields.widthCm).toBe("Enter the width in cm.");
    expect(fields.material).toBe("Enter the material.");
  });

  it("refuses more than 10 images and duplicates", () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ url: `/placeholders/p${i}.webp` }));
    expect(issues(paintingInputSchema.safeParse({ ...painting, images: many })).images).toMatch(
      /at most 10/,
    );
    const twice = [{ url: "/a.webp" }, { url: "/a.webp" }];
    expect(issues(paintingInputSchema.safeParse({ ...painting, images: twice })).images).toMatch(
      /twice/,
    );
  });

  it("refuses unknown fields (strict body)", () => {
    expect(paintingInputSchema.safeParse({ ...painting, gst: 5 }).success).toBe(false);
  });

  it("mark sold needs a note; adjust needs a non-negative stock", () => {
    expect(paintingStockSchema.safeParse({ action: "sold", note: "" }).success).toBe(false);
    expect(paintingStockSchema.safeParse({ action: "sold", note: "Patna mela" }).success).toBe(
      true,
    );
    expect(paintingStockSchema.safeParse({ action: "adjust", stock: -1 }).success).toBe(false);
  });
});

describe("content input", () => {
  it("category: empty optional fields become null", () => {
    expect(
      categoryInputSchema.parse({ nameEn: "Peacock", nameHi: "", imageUrl: "" }),
    ).toMatchObject({
      nameHi: null,
      imageUrl: null,
      slug: "",
      isActive: true,
    });
  });

  it("banner: needs an image, a link for a button, and an end after the start", () => {
    const fields = issues(
      bannerInputSchema.safeParse({
        imageUrl: "",
        titleEn: "Diwali",
        ctaLabelEn: "Shop",
        startsAt: "2026-11-01T10:00",
        endsAt: "2026-10-01T10:00",
      }),
    );
    expect(fields.imageUrl).toBe("Add the banner image.");
    expect(fields.ctaHref).toBe("Add where the button goes.");
    expect(fields.endsAt).toBe("The end must be after the start.");
  });

  it("banner: a picture alone is enough (no title, subtitle or button)", () => {
    const parsed = bannerInputSchema.parse({
      imageUrl: "/placeholders/banner-1.webp",
      titleEn: "",
      subtitleEn: "",
      ctaLabelEn: "",
    });
    expect(parsed).toMatchObject({ titleEn: null, subtitleEn: null, ctaLabelEn: null });
  });

  it("banner: datetime-local values are India time", () => {
    const parsed = bannerInputSchema.parse({
      imageUrl: "/placeholders/banner.webp",
      titleEn: "Diwali",
      startsAt: "2026-11-01T10:00",
    });
    expect(parsed.startsAt?.toISOString()).toBe("2026-11-01T04:30:00.000Z");
  });

  it("media: a YouTube link can stand in for the photo", () => {
    expect(mediaInputSchema.safeParse({ type: "NEWS", titleEn: "DD Bihar" }).success).toBe(false);
    expect(
      mediaInputSchema.safeParse({
        type: "NEWS",
        titleEn: "DD Bihar",
        url: "https://youtu.be/dQw4w9WgXcQ",
      }).success,
    ).toBe(true);
  });

  it("testimonial: optional home photo and 1-5 stars", () => {
    const base = { name: "Priya S.", quoteEn: "Beautiful painting, safely packed." };
    expect(testimonialInputSchema.parse(base)).toMatchObject({ homePhotoUrl: null, rating: null });
    expect(
      testimonialInputSchema.parse({
        ...base,
        homePhotoUrl: "https://res.cloudinary.com/demo/image/upload/wall.jpg",
        rating: 5,
      }),
    ).toMatchObject({ rating: 5 });
    expect(issues(testimonialInputSchema.safeParse({ ...base, rating: 6 })).rating).toBe(
      "Choose 1 to 5 stars.",
    );
    expect(testimonialInputSchema.safeParse({ ...base, homePhotoUrl: "not a link" }).success).toBe(
      false,
    );
  });
});

describe("youtube links", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ?si=abc", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://example.com/watch?v=dQw4w9WgXcQ", null],
    ["not a link", null],
  ])("%s -> %s", (url, id) => {
    expect(youtubeId(url)).toBe(id);
  });
});

describe("cloudinary helpers", () => {
  it("finds our public id in a delivery URL, and only ours", () => {
    expect(
      publicIdFromUrl(
        "https://res.cloudinary.com/demo/image/upload/v1712/krishna-arts/media/abc.jpg",
      ),
    ).toBe("krishna-arts/media/abc");
    expect(
      publicIdFromUrl(
        "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1712/krishna-arts/media/x/y.webp",
      ),
    ).toBe("krishna-arts/media/x/y");
    expect(
      publicIdFromUrl("https://res.cloudinary.com/demo/image/upload/v1/other/abc.jpg"),
    ).toBeNull();
    expect(publicIdFromUrl("/placeholders/painting-navy.webp")).toBeNull();
    expect(isManagedPublicId("krishna-arts/media/../secret")).toBe(false);
  });

  it("signs sorted parameters followed by the secret", () => {
    // Example from Cloudinary's signature documentation.
    expect(signParams({ timestamp: 1315060510, public_id: "sample_image" }, "abcd")).toBe(
      "b4ad47fb4e25c7bf5f92a20089f9db59bc302313",
    );
  });

  it("shrinks only photos larger than 2400 px", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 2400, height: 1800 });
    expect(fitWithin(3000, 6000)).toEqual({ width: 1200, height: 2400 });
    expect(fitWithin(2400, 1600)).toBeNull();
  });

  it("lists images removed on save", () => {
    expect(removedUrls(["/a", "/b", null], ["/b", "/c"])).toEqual(["/a"]);
  });
});

describe("money input", () => {
  it("turns rupees (with Indian commas) into paise", () => {
    expect(rupeesToPaise("18,500")).toBe(1_850_000);
    expect(rupeesToPaise("99.5")).toBe(9_950);
    expect(rupeesToPaise("12.345")).toBeNull();
    expect(rupeesToPaise("")).toBeNull();
  });
});

describe("settings update validation", () => {
  it("keeps valid keys and reports each bad one by its path", () => {
    expect(validateSettingsUpdate({ "site.city": "Patna" })).toEqual({ "site.city": "Patna" });
    try {
      validateSettingsUpdate({
        "site.whatsappNumber": "12",
        "shipping.bihar": -5,
        "home.trustChips": [
          { en: "ok", hi: "" },
          { en: "x".repeat(41), hi: "" },
        ],
        "made.up": 1,
      });
      expect.unreachable();
    } catch (error) {
      const fields = (error as { fields: Record<string, string> }).fields;
      expect(fields["site.whatsappNumber"]).toMatch(/country code/);
      expect(fields["shipping.bihar"]).toBeDefined();
      expect(fields["home.trustChips.1.en"]).toBeDefined();
      expect(fields["made.up"]).toBe("Unknown setting.");
      expect(Object.values(fields)).not.toContain("validation.invalid");
    }
  });
});
