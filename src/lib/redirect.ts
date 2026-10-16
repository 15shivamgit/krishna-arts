// Edge-safe (no Node imports): used by middleware and client forms.

/**
 * Only same-site relative paths are allowed as post-login redirect targets, which prevents open
 * redirects ("//evil.com", "https://evil.com", "/\evil.com").
 */
export function safeRedirectPath(value: string | null | undefined, fallback = "/account"): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(value)) return fallback;
  return value;
}
