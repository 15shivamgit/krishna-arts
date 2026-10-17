import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/i18n/messages/en.json";
import hi from "@/i18n/messages/hi.json";
import { addressSchema } from "@/lib/validations/address";
import { registerSchema } from "@/lib/validations/auth";
import { normalizePhone } from "@/lib/validations/common";

describe("normalizePhone", () => {
  it("stores Indian mobiles with +91 whatever the user typed", () => {
    expect(normalizePhone("98765 43210")).toBe("+919876543210");
    expect(normalizePhone("09876543210")).toBe("+919876543210");
    expect(normalizePhone("+91-98765-43210")).toBe("+919876543210");
  });

  it("accepts international numbers with a country code and rejects junk", () => {
    expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
    expect(normalizePhone("+1 (555) 010-0100")).toBe("+15550100100");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("5876543210")).toBeNull(); // Indian mobiles start with 6-9
  });
});

describe("registerSchema", () => {
  it("lowercases the email, normalizes the phone and reports i18n keys", () => {
    const parsed = registerSchema.parse({
      name: "Asha Devi",
      email: "Asha@Example.COM",
      phone: "9876543210",
      password: "Gold-foil-2026",
    });
    expect(parsed.email).toBe("asha@example.com");
    expect(parsed.phone).toBe("+919876543210");

    const result = registerSchema.safeParse({
      name: "A",
      email: "x",
      phone: "1",
      password: "short",
    });
    expect(result.success).toBe(false);
    const messages = result.error?.issues.map((issue) => issue.message) ?? [];
    expect(messages.every((message) => message.startsWith("validation."))).toBe(true);
  });
});

describe("addressSchema", () => {
  const india = {
    fullName: "Asha Devi",
    phone: "9876543210",
    line1: "12 Boring Road",
    line2: "",
    city: "Patna",
    state: "bihar",
    pincode: "800001",
    country: "in",
  };

  it("checks Indian states and pincodes and stores the canonical state name", () => {
    const parsed = addressSchema.parse(india);
    expect(parsed.state).toBe("Bihar");
    expect(parsed.country).toBe("IN");
    expect(parsed.line2).toBeNull();
    expect(addressSchema.safeParse({ ...india, pincode: "80001" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...india, state: "Atlantis" }).success).toBe(false);
  });

  it("parses its own output again (the browser sends parsed values to the API)", () => {
    const once = addressSchema.parse(india);
    expect(addressSchema.parse(once)).toEqual(once);
    const profile = registerSchema.parse({
      name: "Asha Devi",
      email: "asha@example.com",
      phone: "9876543210",
      password: "Gold-foil-2026",
    });
    expect(registerSchema.parse(profile)).toEqual(profile);
  });

  it("accepts any region and postal code abroad", () => {
    const parsed = addressSchema.parse({
      ...india,
      phone: "+44 7700 900123",
      state: "Greater London",
      pincode: "NW1 6XE",
      country: "GB",
    });
    expect(parsed.state).toBe("Greater London");
    expect(addressSchema.safeParse({ ...india, country: "XX" }).success).toBe(false);
  });
});

describe("translations", () => {
  type Tree = { [key: string]: string | Tree };
  const flatten = (tree: Tree, prefix = ""): string[] =>
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === "string" ? [`${prefix}${key}`] : flatten(value, `${prefix}${key}.`),
    );

  it("has every English key in Hindi too", () => {
    const hindi = new Set(flatten(hi as Tree));
    expect(flatten(en as Tree).filter((key) => !hindi.has(key))).toEqual([]);
  });

  it("defines every validation.* key used in the source", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) {
          if (name !== "generated") walk(full);
        } else if (/\.(ts|tsx)$/.test(name)) files.push(full);
      }
    };
    walk(path.join(process.cwd(), "src"));
    const used = new Set<string>();
    for (const file of files) {
      for (const match of readFileSync(file, "utf8").matchAll(/"validation\.([A-Za-z]+)"/g))
        used.add(match[1]!);
    }
    const defined = new Set(Object.keys((en as Tree).validation as Tree));
    expect([...used].filter((key) => !defined.has(key))).toEqual([]);
    expect(used.size).toBeGreaterThan(10);
  });
});
