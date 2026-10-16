import { afterEach, describe, expect, it, vi } from "vitest";
import { selectTransport } from "@/lib/email";
import {
  escapeHtml,
  passwordChangedEmail,
  passwordResetEmail,
  welcomeEmail,
} from "@/lib/email/templates";
import {
  brevoTransport,
  consoleTransport,
  parseAddress,
  resendTransport,
} from "@/lib/email/transports";
import { parseEnv } from "@/lib/env";

const ctx = { siteName: "Krishna Arts", siteUrl: "https://krishnaarts.in" };

const baseEnv = {
  NEXT_PUBLIC_SITE_URL: "https://krishnaarts.in",
  NEXT_PUBLIC_SITE_NAME: "Krishna Arts",
  DATABASE_URL: "mysql://u:p@localhost:3306/krishna_arts",
  AUTH_SECRET: "x".repeat(32),
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("templates", () => {
  it("escapes user-controlled values", () => {
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;",
    );
    const mail = welcomeEmail(ctx, {
      to: "a@example.com",
      name: "<b>Asha</b>",
      shopUrl: "https://krishnaarts.in/shop",
    });
    expect(mail.html).not.toContain("<b>Asha</b>");
    expect(mail.html).toContain("&lt;b&gt;Asha&lt;/b&gt;");
  });

  it("includes the reset link in html and text and states the expiry", () => {
    const mail = passwordResetEmail(ctx, {
      to: "a@example.com",
      name: "Asha",
      resetUrl: "https://krishnaarts.in/reset-password?token=abc123",
      expiresInMinutes: 30,
    });
    expect(mail.text).toContain("https://krishnaarts.in/reset-password?token=abc123");
    expect(mail.html).toContain("https://krishnaarts.in/reset-password?token=abc123");
    expect(mail.text).toContain("30 minutes");
  });

  it("tells the user when the password changed, with a security note", () => {
    const mail = passwordChangedEmail(ctx, { to: "a@example.com", name: "Asha" });
    expect(mail.subject).toContain("password was changed");
    expect(mail.text).toContain("contact us");
  });
});

describe("transports", () => {
  it("parses display-name addresses", () => {
    expect(parseAddress("Krishna Arts <info@krishnaarts.in>")).toEqual({
      name: "Krishna Arts",
      email: "info@krishnaarts.in",
    });
    expect(parseAddress("info@krishnaarts.in")).toEqual({ email: "info@krishnaarts.in" });
  });

  it("console transport prints to the terminal and sends nothing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await consoleTransport.send(
      { to: "a@example.com", subject: "Hello", html: "<p>x</p>", text: "Body text" },
      "Krishna Arts <info@krishnaarts.in>",
    );
    const printed = warn.mock.calls.map((call) => String(call[0])).join("\n");
    expect(printed).toContain("a@example.com");
    expect(printed).toContain("Body text");
  });

  it("resend posts the documented payload with a bearer key", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await resendTransport("re_key").send(
      { to: "a@example.com", subject: "S", html: "<p>h</p>", text: "t", replyTo: "r@example.com" },
      "Krishna Arts <info@krishnaarts.in>",
    );
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer re_key");
    expect(JSON.parse(String(init.body))).toMatchObject({
      from: "Krishna Arts <info@krishnaarts.in>",
      to: ["a@example.com"],
      reply_to: "r@example.com",
    });
  });

  it("brevo posts sender and recipient objects with an api-key header", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    await brevoTransport("xkey").send(
      { to: "a@example.com", subject: "S", html: "<p>h</p>", text: "t" },
      "Krishna Arts <info@krishnaarts.in>",
    );
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect((init.headers as Record<string, string>)["api-key"]).toBe("xkey");
    expect(JSON.parse(String(init.body))).toMatchObject({
      sender: { name: "Krishna Arts", email: "info@krishnaarts.in" },
      to: [{ email: "a@example.com" }],
    });
  });

  it("does not leak the provider response body in the error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("secret-link-echo", { status: 422 })),
    );
    await expect(
      resendTransport("k").send({ to: "a@b.co", subject: "S", html: "", text: "" }, "x@y.co"),
    ).rejects.toThrow(/HTTP 422/);
    await expect(
      resendTransport("k").send({ to: "a@b.co", subject: "S", html: "", text: "" }, "x@y.co"),
    ).rejects.not.toThrow(/secret-link-echo/);
  });
});

describe("transport selection and production rules", () => {
  it("falls back to the console transport without provider keys (development)", () => {
    expect(selectTransport(parseEnv({ ...baseEnv, NODE_ENV: "development" })).name).toBe("console");
  });

  it("uses the configured provider", () => {
    const env = parseEnv({ ...baseEnv, EMAIL_PROVIDER: "resend", RESEND_API_KEY: "re_x" });
    expect(selectTransport(env).name).toBe("resend");
  });

  it("requires a real provider in production", () => {
    expect(() => parseEnv({ ...baseEnv, NODE_ENV: "production" })).toThrow(/EMAIL_PROVIDER/);
    expect(() =>
      parseEnv({
        ...baseEnv,
        NODE_ENV: "production",
        EMAIL_PROVIDER: "resend",
        EMAIL_FROM: "Krishna Arts <info@krishnaarts.in>",
        NEXTAUTH_URL: "https://krishnaarts.in",
      }),
    ).toThrow(/RESEND_API_KEY/);
  });
});
