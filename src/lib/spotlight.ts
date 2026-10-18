// Home "Artist's pick" (Settings > Home and About): the painting the owners chose, else the first
// available featured painting. Returns the slugs to try in order; the page shows the first one
// that is still public and not sold.

export function spotlightCandidates(
  chosenSlug: string | null,
  featured: readonly { slug: string; sold: boolean }[],
): string[] {
  const available = featured.filter((painting) => !painting.sold).map((painting) => painting.slug);
  return [...new Set([...(chosenSlug ? [chosenSlug] : []), ...available])];
}
