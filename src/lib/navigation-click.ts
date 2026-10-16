// Decides whether a click on a link starts a page navigation (so the loading bar should show).
// Pure so it can be tested without a browser.

export interface ClickLike {
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export interface AnchorLike {
  href: string;
  target: string;
  hasDownload: boolean;
}

export type NavigationKind = "none" | "page" | "same-page";

/**
 * "page": a different path on this site (the bar runs until the pathname changes).
 * "same-page": same path, different query (filters and sorting); the bar flashes briefly.
 * "none": opens elsewhere, downloads, hash jumps, modified clicks, other origins and schemes.
 */
export function navigationKind(
  click: ClickLike,
  anchor: AnchorLike,
  current: { origin: string; pathname: string; search: string },
): NavigationKind {
  if (click.defaultPrevented || click.button !== 0) return "none";
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return "none";
  if (anchor.hasDownload || (anchor.target && anchor.target !== "_self")) return "none";

  let url: URL;
  try {
    url = new URL(anchor.href, current.origin);
  } catch {
    return "none";
  }
  if (url.origin !== current.origin) return "none";
  if (url.pathname === current.pathname) {
    if (url.search === current.search) return "none"; // same URL or a #hash jump
    return "same-page";
  }
  return "page";
}
