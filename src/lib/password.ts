import { hash, verify } from "@node-rs/argon2";

// argon2id with the library defaults (memory-hard, per OWASP guidance). Plain passwords are never
// logged or returned anywhere; only these two functions touch them.

export async function hashPassword(password: string): Promise<string> {
  return hash(password);
}

// A real hash of a throwaway value, verified against when the account does not exist so that
// "unknown email" and "wrong password" take the same time (no user enumeration by timing).
let dummyHashPromise: Promise<string> | undefined;

export async function verifyPassword(
  storedHash: string | null | undefined,
  password: string,
): Promise<boolean> {
  if (!storedHash) {
    dummyHashPromise ??= hash("krishna-arts-timing-equalizer-not-a-real-password");
    await verify(await dummyHashPromise, password).catch(() => false);
    return false;
  }
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}

// Short list of passwords that satisfy "8+ characters with a letter and a number" but are
// trivially guessable (security.md: check against trivially weak passwords).
const WEAK_PASSWORDS = new Set([
  "password1",
  "password12",
  "password123",
  "passw0rd",
  "qwerty123",
  "qwerty1234",
  "abc12345",
  "abcd1234",
  "12345678a",
  "1234567a",
  "iloveyou1",
  "welcome1",
  "welcome123",
  "admin123",
  "admin1234",
  "letmein123",
  "india123",
  "india@123",
  "krishna123",
  "krishnaarts1",
]);

export function isWeakPassword(password: string, context: { email?: string; name?: string } = {}) {
  const lower = password.toLowerCase();
  if (WEAK_PASSWORDS.has(lower)) return true;
  if (/^(.)\1+\d*$/.test(lower)) return true; // "aaaaaaaa1"
  const emailLocal = context.email?.split("@")[0]?.toLowerCase();
  if (emailLocal && emailLocal.length >= 4 && lower.includes(emailLocal)) return true;
  return false;
}
