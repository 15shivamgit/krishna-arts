import { z } from "zod";

// Validated once at server startup (src/instrumentation.ts). Import only from server code.
// Variables of later phases (Razorpay, Cloudinary, email) are optional so the project runs before
// those accounts exist; each phase tightens its own variables (DECISIONS.md, Kratavo ADR-014).

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankToUndefined, schema.optional());

const providerName = <T extends [string, ...string[]]>(values: T) =>
  optional(
    z.preprocess(
      (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
      z.enum(values),
    ),
  );

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_SITE_NAME: z.string().trim().min(1),

  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .startsWith("mysql://", "DATABASE_URL must be a mysql:// URL"),

  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters (see .env.example)"),
  NEXTAUTH_URL: optional(z.url()),

  // Used only by prisma/seed.ts.
  SEED_ADMIN_EMAIL: optional(z.email()),
  SEED_ADMIN_PASSWORD: optional(z.string()),

  RAZORPAY_KEY_ID: optional(z.string()),
  RAZORPAY_KEY_SECRET: optional(z.string()),
  RAZORPAY_WEBHOOK_SECRET: optional(z.string()),

  CLOUDINARY_CLOUD_NAME: optional(z.string()),
  CLOUDINARY_API_KEY: optional(z.string()),
  CLOUDINARY_API_SECRET: optional(z.string()),
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: optional(z.string()),

  EMAIL_PROVIDER: providerName(["resend", "brevo"]),
  RESEND_API_KEY: optional(z.string()),
  BREVO_API_KEY: optional(z.string()),
  EMAIL_FROM: optional(z.string()),
  EMAIL_REPLY_TO: optional(z.email()),

  UPSTASH_REDIS_REST_URL: optional(z.url()),
  UPSTASH_REDIS_REST_TOKEN: optional(z.string()),
  // Proxies in front of the app that append to X-Forwarded-For (Nginx: 1). 0 ignores the header.
  TRUSTED_PROXY_HOPS: optional(z.coerce.number().int().min(0).max(5)),

  NEXT_PUBLIC_GA_ID: optional(z.string()),
});

// Production rules are checked when the server starts, not during `next build`.
const envSchema = baseEnvSchema.superRefine((env, ctx) => {
  if (Boolean(env.RAZORPAY_KEY_ID) !== Boolean(env.RAZORPAY_KEY_SECRET)) {
    ctx.addIssue({
      code: "custom",
      path: ["RAZORPAY_KEY_SECRET"],
      message: "Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or neither",
    });
  }
  if (env.NODE_ENV !== "production") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const require = (key: string, present: boolean, message: string) => {
    if (!present) ctx.addIssue({ code: "custom", path: [key], message });
  };
  require("NEXTAUTH_URL", Boolean(env.NEXTAUTH_URL), "Set NEXTAUTH_URL in production");
  require("EMAIL_PROVIDER", Boolean(
    env.EMAIL_PROVIDER,
  ), "Set EMAIL_PROVIDER (resend or brevo) in production");
  require("EMAIL_FROM", Boolean(env.EMAIL_FROM), "Set EMAIL_FROM in production");
  if (env.EMAIL_PROVIDER === "resend") {
    require("RESEND_API_KEY", Boolean(env.RESEND_API_KEY), "RESEND_API_KEY is required for resend");
  }
  if (env.EMAIL_PROVIDER === "brevo") {
    require("BREVO_API_KEY", Boolean(env.BREVO_API_KEY), "BREVO_API_KEY is required for brevo");
  }
  if (env.RAZORPAY_KEY_ID) {
    require("RAZORPAY_WEBHOOK_SECRET", Boolean(
      env.RAZORPAY_WEBHOOK_SECRET,
    ), "Set RAZORPAY_WEBHOOK_SECRET in production when Razorpay keys are set");
  }
});

export type Env = z.infer<typeof envSchema>;

function readProcessEnv(): Record<string, string | undefined> {
  const keys = Object.keys(baseEnvSchema.shape);
  return Object.fromEntries(keys.map((key) => [key, process.env[key]]));
}

export function parseEnv(source: Record<string, string | undefined> = readProcessEnv()): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;

  const lines = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
  throw new Error(
    `Invalid environment variables:\n${lines.join("\n")}\nSee .env.example and docs/specs/02-architecture.md.`,
  );
}

let cached: Env | undefined;

/** Lazily validated, cached environment. Throws a descriptive error when something is missing. */
export function getEnv(): Env {
  cached ??= parseEnv();
  return cached;
}

/** Tests only: forget the parsed environment so changed process.env values are read again. */
export function resetEnvCache(): void {
  cached = undefined;
}
