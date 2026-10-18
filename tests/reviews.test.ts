import { describe, expect, it } from "vitest";
import { isReviewImageUrl } from "@/lib/cloudinary";
import { mergeHomeReviews } from "@/lib/home-reviews";
import { reviewInputSchema, reviewQuerySchema } from "@/lib/validations/review";
import { publicName } from "@/services/reviews";

// Painting reviews (owner request 2026-10-18): the public name, the form rules, the photo folder
// check and how buyer reviews and testimonials share the home section.

describe("publicName", () => {
  it("shows the first name and the last name's initial", () => {
    expect(publicName("Asha Devi Sharma")).toBe("Asha S.");
    expect(publicName("  ravi   kumar ")).toBe("ravi K.");
    expect(publicName("Meena")).toBe("Meena");
    expect(publicName("सुनीता देवी")).toBe("सुनीता द.");
    expect(publicName("   ")).toBe("Buyer");
  });
});

describe("review form", () => {
  const valid = { orderItemId: "item1", rating: 5, body: "Beautiful gold work, looks lovely." };

  it("accepts 1-5 stars, 10+ characters and an optional photo", () => {
    expect(reviewInputSchema.parse({ ...valid, photoUrl: "" }).photoUrl).toBeNull();
    expect(reviewInputSchema.parse(valid).photoUrl).toBeNull();
  });

  it("refuses missing stars, out-of-range stars and very short text", () => {
    const message = (input: unknown) =>
      reviewInputSchema.safeParse(input).error?.issues[0]?.message;
    expect(message({ ...valid, rating: 0 })).toBe("validation.ratingRequired");
    expect(message({ ...valid, rating: 6 })).toBe("validation.ratingRequired");
    expect(message({ ...valid, rating: 4.5 })).toBe("validation.ratingRequired");
    expect(message({ ...valid, body: "  nice  " })).toBe("validation.reviewMin");
    expect(reviewInputSchema.safeParse({ ...valid, status: "APPROVED" }).success).toBe(false);
  });

  it("the admin list shows reviews waiting for approval first", () => {
    expect(reviewQuerySchema.parse({}).status).toBe("PENDING");
  });
});

describe("isReviewImageUrl", () => {
  const env = { CLOUDINARY_CLOUD_NAME: "zzcloud" } as Parameters<typeof isReviewImageUrl>[1];
  const base = "https://res.cloudinary.com/zzcloud/image/upload/";

  it("accepts only photos in our cloud's reviews folder", () => {
    expect(isReviewImageUrl(`${base}v1712/krishna-arts/reviews/abc_12.jpg`, env)).toBe(true);
    expect(isReviewImageUrl(`${base}krishna-arts/reviews/abc.webp`, env)).toBe(true);
    expect(isReviewImageUrl(`${base}v1/krishna-arts/media/abc.jpg`, env)).toBe(false);
    expect(isReviewImageUrl(`${base}v1/krishna-arts/reviews/../media/a.jpg`, env)).toBe(false);
    expect(isReviewImageUrl(`${base}v1/krishna-arts/reviews/a.svg`, env)).toBe(false);
    expect(
      isReviewImageUrl(
        "https://res.cloudinary.com/other/image/upload/krishna-arts/reviews/a.jpg",
        env,
      ),
    ).toBe(false);
    expect(isReviewImageUrl(`${base}krishna-arts/reviews/a.jpg`, {} as typeof env)).toBe(false);
  });
});

describe("mergeHomeReviews", () => {
  it("puts up to 3 newest buyer reviews first, then testimonials, up to 6", () => {
    expect(mergeHomeReviews(["r1", "r2", "r3", "r4"], ["t1", "t2", "t3", "t4"])).toEqual([
      "r1",
      "r2",
      "r3",
      "t1",
      "t2",
      "t3",
    ]);
  });

  it("fills the room with more buyer reviews when testimonials are few", () => {
    expect(mergeHomeReviews(["r1", "r2", "r3", "r4", "r5"], ["t1"])).toEqual([
      "r1",
      "r2",
      "r3",
      "t1",
      "r4",
      "r5",
    ]);
    expect(mergeHomeReviews([], ["t1", "t2"])).toEqual(["t1", "t2"]);
  });
});
