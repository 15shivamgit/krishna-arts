// Painting hashtags (owner request 2026-10-18). A tag is stored without the "#", in lower case,
// words joined by "-": "#Pooja Room" → "pooja-room". Hindi letters are kept ("#दिवाली").

export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 40;
/** Letters and numbers of any script, words joined by single dashes. */
export const TAG_PATTERN = /^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u;

/** One tag as typed → its stored form, or "" when nothing usable is left. */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, "")
    .toLocaleLowerCase("en-IN")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_TAG_LENGTH)
    .replace(/-+$/, "");
}

/**
 * The admin's tag box → tags in order, without repeats: tags are separated by "#", commas or
 * new lines, so "#pooja room, #diwali" gives ["pooja-room", "diwali"]. At most MAX_TAGS.
 */
export function parseTags(text: string): string[] {
  const parts = text.includes("#") ? text.split(/[#,\n]+/) : text.split(/[,\n]+|\s+/);
  const tags: string[] = [];
  for (const part of parts) {
    const tag = normalizeTag(part);
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags.slice(0, MAX_TAGS);
}

/** "#diwali #pooja-room" for the admin's tag box. */
export function formatTags(tags: readonly string[]): string {
  return tags.map((tag) => `#${tag}`).join(" ");
}
