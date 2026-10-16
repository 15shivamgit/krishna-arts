import type { EmailMessage } from "./types";

// Plain HTML that renders in every mail client, plus a text twin. Every interpolated value goes
// through escapeHtml; URLs are built by the caller from the configured site URL.
// Emails are in English with the brand name (docs/specs/05-integrations.md).

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface Layout {
  siteName: string;
  heading: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  footer?: string;
}

// Brand colours from globals.css: gold #8f6808 button, maroon #7a1f2b heading, cream background.
function renderHtml(layout: Layout): string {
  const paragraphs = layout.paragraphs
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${escapeHtml(p)}</p>`)
    .join("");
  const action = layout.action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(layout.action.url)}" style="background:#8f6808;color:#ffffff;padding:12px 24px;border-radius:10px;text-decoration:none;display:inline-block;font-weight:600">${escapeHtml(layout.action.label)}</a></p><p style="margin:0 0 16px;font-size:13px;color:#6b5a4c">If the button does not work, copy this link into your browser:<br>${escapeHtml(layout.action.url)}</p>`
    : "";
  const footer = layout.footer
    ? `<p style="margin:24px 0 0;font-size:13px;color:#6b5a4c">${escapeHtml(layout.footer)}</p>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#fffdf8;font-family:Arial,Helvetica,sans-serif;color:#2b1d16"><div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eadfc6;border-radius:16px;padding:32px"><p style="margin:0 0 4px;font-size:22px;font-weight:700;color:#7a1f2b;font-family:Georgia,serif">${escapeHtml(layout.siteName)}</p><div style="height:3px;width:56px;background:#b8860b;margin:0 0 24px"></div><h1 style="margin:0 0 16px;font-size:20px">${escapeHtml(layout.heading)}</h1>${paragraphs}${action}${footer}</div></body></html>`;
}

function renderText(layout: Layout): string {
  return [
    layout.siteName,
    "",
    layout.heading,
    "",
    ...layout.paragraphs.flatMap((p) => [p, ""]),
    ...(layout.action ? [`${layout.action.label}: ${layout.action.url}`, ""] : []),
    ...(layout.footer ? [layout.footer] : []),
  ].join("\n");
}

export function build(to: string, subject: string, layout: Layout): EmailMessage {
  return { to, subject, html: renderHtml(layout), text: renderText(layout) };
}

export interface TemplateContext {
  siteName: string;
  siteUrl: string;
}

const SECURITY_FOOTER =
  "If you did not do this, reply to this email or contact us on WhatsApp right away.";

export function firstName(name: string | null): string {
  return name?.trim().split(/\s+/)[0] || "there";
}

export function welcomeEmail(
  ctx: TemplateContext,
  input: { to: string; name: string; shopUrl: string },
) {
  return build(input.to, `Welcome to ${ctx.siteName}`, {
    siteName: ctx.siteName,
    heading: `Namaste ${firstName(input.name)}, welcome!`,
    paragraphs: [
      `Your ${ctx.siteName} account is ready. You can now order our handmade gold foil paintings, request a custom painting and follow your orders from your account.`,
    ],
    action: { label: "See the paintings", url: input.shopUrl },
  });
}

export function passwordResetEmail(
  ctx: TemplateContext,
  input: { to: string; name: string | null; resetUrl: string; expiresInMinutes: number },
) {
  return build(input.to, `Reset your ${ctx.siteName} password`, {
    siteName: ctx.siteName,
    heading: "Reset your password",
    paragraphs: [
      `Hi ${firstName(input.name)}, we received a request to reset your password.`,
      `This link works once and expires in ${input.expiresInMinutes} minutes.`,
    ],
    action: { label: "Choose a new password", url: input.resetUrl },
    footer: "If you did not ask for this, you can ignore this email. Your password stays the same.",
  });
}

export function passwordChangedEmail(
  ctx: TemplateContext,
  input: { to: string; name: string | null },
) {
  return build(input.to, `Your ${ctx.siteName} password was changed`, {
    siteName: ctx.siteName,
    heading: "Your password was changed",
    paragraphs: [
      `Hi ${firstName(input.name)}, the password for your ${ctx.siteName} account was just changed. Other devices are signed out.`,
    ],
    footer: SECURITY_FOOTER,
  });
}
