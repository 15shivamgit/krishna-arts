import { describe, expect, it } from "vitest";
import { formatTags, MAX_TAGS, normalizeTag, parseTags, TAG_PATTERN } from "@/lib/tags";

describe("hashtags", () => {
  it("normalises one tag: no #, lower case, words joined by dashes, Hindi kept", () => {
    expect(normalizeTag("#Pooja Room")).toBe("pooja-room");
    expect(normalizeTag("  ##Gift!! ")).toBe("gift");
    expect(normalizeTag("#दिवाली")).toBe("दिवाली");
    expect(normalizeTag("#")).toBe("");
    expect(TAG_PATTERN.test("pooja-room")).toBe(true);
    expect(TAG_PATTERN.test("दिवाली-उपहार")).toBe(true);
    expect(TAG_PATTERN.test("bad tag")).toBe(false);
  });

  it("reads the admin's box: # separated (spaces inside a tag allowed) or plain words", () => {
    expect(parseTags("#pooja room #Diwali, #gift #diwali")).toEqual([
      "pooja-room",
      "diwali",
      "gift",
    ]);
    expect(parseTags("diwali gift, wedding")).toEqual(["diwali", "gift", "wedding"]);
    expect(parseTags("")).toEqual([]);
    expect(parseTags(Array.from({ length: 15 }, (_, i) => `#t${i}`).join(" "))).toHaveLength(
      MAX_TAGS,
    );
  });

  it("formats tags back for the box", () => {
    expect(formatTags(["diwali", "pooja-room"])).toBe("#diwali #pooja-room");
  });
});
