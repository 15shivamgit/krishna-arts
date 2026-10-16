import { getEnv } from "@/lib/env";
import { brevoTransport, consoleTransport, resendTransport } from "./transports";
import type { EmailMessage, EmailTransport } from "./types";

export type { EmailMessage } from "./types";

const DEFAULT_FROM = "Krishna Arts <no-reply@example.com>";

/**
 * Resend or Brevo when configured (EMAIL_PROVIDER), otherwise the console transport, which prints
 * the email in the terminal (development and tests only; production env validation requires a provider).
 */
export function selectTransport(env = getEnv()): EmailTransport {
  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY)
    return resendTransport(env.RESEND_API_KEY);
  if (env.EMAIL_PROVIDER === "brevo" && env.BREVO_API_KEY) return brevoTransport(env.BREVO_API_KEY);
  return consoleTransport;
}

/**
 * Sends an email and never throws: a mail outage must not fail registration or reveal whether an
 * account exists (Kratavo ADR-023). Failures are logged without the message body.
 */
export async function sendEmail(message: EmailMessage): Promise<{ sent: boolean }> {
  const env = getEnv();
  const transport = selectTransport(env);
  try {
    await transport.send(
      { ...message, replyTo: message.replyTo ?? env.EMAIL_REPLY_TO },
      env.EMAIL_FROM ?? DEFAULT_FROM,
    );
    return { sent: true };
  } catch (error) {
    console.error(
      `[email] ${transport.name} failed:`,
      error instanceof Error ? error.message : "unknown error",
    );
    return { sent: false };
  }
}

export function templateContext() {
  const env = getEnv();
  return {
    siteName: env.NEXT_PUBLIC_SITE_NAME,
    siteUrl: env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, ""),
  };
}
