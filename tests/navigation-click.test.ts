import { describe, expect, it } from "vitest";
import { navigationKind } from "@/lib/navigation-click";

const click = {
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
};
const here = { origin: "https://krishnaarts.in", pathname: "/shop", search: "" };
const link = (href: string, extra: Partial<{ target: string; hasDownload: boolean }> = {}) => ({
  href,
  target: "",
  hasDownload: false,
  ...extra,
});

describe("navigationKind", () => {
  it("a different page on this site shows the bar", () => {
    expect(navigationKind(click, link("https://krishnaarts.in/cart"), here)).toBe("page");
    expect(navigationKind(click, link("/product/x"), here)).toBe("page");
  });

  it("a query-only change is a short flash", () => {
    expect(navigationKind(click, link("/shop?sort=newest"), here)).toBe("same-page");
  });

  it("ignores everything that does not navigate this tab", () => {
    expect(navigationKind(click, link("/shop"), here)).toBe("none"); // same URL
    expect(navigationKind(click, link("/shop#reviews"), here)).toBe("none"); // hash jump
    expect(navigationKind(click, link("https://example.com/x"), here)).toBe("none");
    expect(navigationKind(click, link("mailto:a@b.co"), here)).toBe("none");
    expect(navigationKind(click, link("/cart", { target: "_blank" }), here)).toBe("none");
    expect(navigationKind(click, link("/invoice.pdf", { hasDownload: true }), here)).toBe("none");
    expect(navigationKind({ ...click, ctrlKey: true }, link("/cart"), here)).toBe("none");
    expect(navigationKind({ ...click, metaKey: true }, link("/cart"), here)).toBe("none");
    expect(navigationKind({ ...click, button: 1 }, link("/cart"), here)).toBe("none");
    expect(navigationKind({ ...click, defaultPrevented: true }, link("/cart"), here)).toBe("none");
  });
});
