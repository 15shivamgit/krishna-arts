import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

const base = {
  NODE_ENV: "development",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_SITE_NAME: "Krishna Arts",
  DATABASE_URL: "mysql://user:pass@localhost:3307/krishna_arts",
};

describe("parseEnv", () => {
  it("accepts a minimal development environment", () => {
    expect(parseEnv(base).DATABASE_URL).toContain("krishna_arts");
  });

  it("fails loudly and names the variable when DATABASE_URL is missing", () => {
    expect(() => parseEnv({ ...base, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it("rejects a non-MySQL database URL", () => {
    expect(() => parseEnv({ ...base, DATABASE_URL: "postgres://x" })).toThrow(/mysql:\/\//);
  });

  it("treats blank optional values as not configured", () => {
    expect(parseEnv({ ...base, EMAIL_PROVIDER: "  " }).EMAIL_PROVIDER).toBeUndefined();
  });

  it("requires both Razorpay keys or neither", () => {
    expect(() => parseEnv({ ...base, RAZORPAY_KEY_ID: "rzp_test_x" })).toThrow(
      /RAZORPAY_KEY_SECRET/,
    );
  });

  it("requires auth and email settings in production", () => {
    expect(() => parseEnv({ ...base, NODE_ENV: "production" })).toThrow(/AUTH_SECRET/);
  });
});
