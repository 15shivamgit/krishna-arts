import { describe, expect, it } from "vitest";
import { spotlightCandidates } from "@/lib/spotlight";

const featured = [
  { slug: "durga", sold: false },
  { slug: "balaji", sold: true },
  { slug: "ganesha", sold: false },
];

describe("spotlightCandidates", () => {
  it("tries the owners' choice first, then available featured paintings, without repeats", () => {
    expect(spotlightCandidates("ganesha", featured)).toEqual(["ganesha", "durga"]);
    expect(spotlightCandidates("lakshmi", featured)).toEqual(["lakshmi", "durga", "ganesha"]);
  });

  it("falls back to available featured paintings when nothing is chosen", () => {
    expect(spotlightCandidates(null, featured)).toEqual(["durga", "ganesha"]);
    expect(spotlightCandidates(null, [])).toEqual([]);
  });
});
