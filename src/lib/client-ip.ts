// Client IP for rate limiting. `X-Forwarded-For` is a list that every proxy appends to, so its
// FIRST entry is whatever the client chose to send. Only the entries our own proxies added can be
// trusted: with N trusted proxies in front of the app, the client address is the Nth from the right.
// (Nginx with `proxy_add_x_forwarded_for`, or Vercel, is 1 hop. See .env.example.)

interface HeaderReader {
  get(name: string): string | null;
}

export function resolveClientIp(
  forwardedFor: string | null | undefined,
  realIp: string | null | undefined,
  trustedHops: number,
): string {
  if (trustedHops <= 0) return "unknown";

  const chain = (forwardedFor ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const trusted = chain[chain.length - trustedHops];
  return trusted || chain[0] || realIp?.trim() || "unknown";
}

function trustedHops(): number {
  const parsed = Number(process.env.TRUSTED_PROXY_HOPS ?? "1");
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 5 ? parsed : 1;
}

export function clientIpFromHeaders(headers: HeaderReader): string {
  return resolveClientIp(headers.get("x-forwarded-for"), headers.get("x-real-ip"), trustedHops());
}
