import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Guest cart cookie: `<token>.<signature>`. The token is 32 random bytes and is what the database
// stores in Cart.guestToken; the signature (HMAC-SHA256 with a key derived from AUTH_SECRET) lets
// the server reject forged or mangled cookies without a database lookup.

export const CART_COOKIE = "cart_token";
export const CART_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function signature(token: string, secret: string): string {
  return createHmac("sha256", `cart-token:${secret}`).update(token).digest("base64url");
}

export function generateCartToken(): string {
  return randomBytes(32).toString("base64url");
}

export function signCartToken(token: string, secret: string): string {
  return `${token}.${signature(token, secret)}`;
}

/** Returns the token when the cookie value is well formed and correctly signed, otherwise null. */
export function verifyCartCookie(value: string | undefined | null, secret: string): string | null {
  if (!value) return null;
  const dot = value.indexOf(".");
  if (dot < 0) return null;
  const token = value.slice(0, dot);
  const provided = value.slice(dot + 1);
  if (!TOKEN_PATTERN.test(token)) return null;

  const expected = signature(token, secret);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return token;
}
