import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

export interface RateLimitRule {
  /** Namespaces the counter, e.g. "auth". */
  name: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Limits per IP from docs/specs/02-architecture.md (Security). */
export const RATE_LIMITS = {
  auth: { name: "auth", limit: 10, windowSeconds: 15 * 60 },
  forgotPassword: { name: "forgot-password", limit: 5, windowSeconds: 60 * 60 },
  checkout: { name: "checkout", limit: 20, windowSeconds: 10 * 60 },
  search: { name: "search", limit: 60, windowSeconds: 60 },
  contact: { name: "contact", limit: 5, windowSeconds: 60 * 60 },
  newsletter: { name: "newsletter", limit: 5, windowSeconds: 60 * 60 },
  customRequest: { name: "custom-request", limit: 5, windowSeconds: 60 * 60 },
  review: { name: "review", limit: 10, windowSeconds: 60 * 60 },
  uploadSign: { name: "upload-sign", limit: 30, windowSeconds: 60 * 60 },
  // Guest carts are created on the first add, so adds need a cap to stop row spam.
  cartAdd: { name: "cart-add", limit: 60, windowSeconds: 10 * 60 },
} as const satisfies Record<string, RateLimitRule>;

// ---- In-memory fallback (single server only; used when Upstash is not configured) ----
const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_BUCKETS = 10_000;

export function memoryLimit(key: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
  const windowMs = rule.windowSeconds * 1000;
  const bucketKey = `${rule.name}:${key}`;

  if (buckets.size >= MAX_BUCKETS) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    // Still full: drop the oldest tenth (a Map keeps insertion order). Clearing everything would
    // let a flood of throw-away keys reset the counters of real offenders.
    let drop = buckets.size >= MAX_BUCKETS ? Math.ceil(MAX_BUCKETS / 10) : 0;
    for (const k of buckets.keys()) {
      if (drop-- <= 0) break;
      buckets.delete(k);
    }
  }

  const current = buckets.get(bucketKey);
  if (!current || current.resetAt <= now) {
    buckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: rule.limit - 1, retryAfterSeconds: 0 };
  }

  current.count += 1;
  if (current.count > rule.limit) {
    return {
      success: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  return { success: true, remaining: rule.limit - current.count, retryAfterSeconds: 0 };
}

/** Test helper: clears in-memory counters. */
export function resetMemoryRateLimits(): void {
  buckets.clear();
}

// ---- Upstash (primary) ----
const limiters = new Map<string, Ratelimit>();
let redis: Redis | undefined;

function upstashLimiter(rule: RateLimitRule): Ratelimit | null {
  const env = getEnv();
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return null;

  redis ??= new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
  let limiter = limiters.get(rule.name);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      prefix: `krishna-arts:rl:${rule.name}`,
      limiter: Ratelimit.slidingWindow(rule.limit, `${rule.windowSeconds} s`),
    });
    limiters.set(rule.name, limiter);
  }
  return limiter;
}

/** Checks `key` (usually the client IP) against `rule`. Falls back to memory if Redis fails. */
export async function rateLimit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const limiter = upstashLimiter(rule);
  if (limiter) {
    try {
      const result = await limiter.limit(key);
      return {
        success: result.success,
        remaining: result.remaining,
        retryAfterSeconds: result.success
          ? 0
          : Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
      };
    } catch (error) {
      console.error("Rate limiter unavailable, using in-memory fallback", error);
    }
  }
  return memoryLimit(key, rule);
}

/** Throws AppError(RATE_LIMITED) with a Retry-After header when the limit is exceeded. */
export async function enforceRateLimit(key: string, rule: RateLimitRule): Promise<void> {
  const result = await rateLimit(key, rule);
  if (!result.success) {
    throw new AppError("RATE_LIMITED", "Too many requests. Please try again shortly.", {
      headers: { "Retry-After": String(result.retryAfterSeconds) },
    });
  }
}

/** Client IP behind the configured number of trusted proxies (see `lib/client-ip.ts`). */
export function getClientIp(request: Request): string {
  return clientIpFromHeaders(request.headers);
}
