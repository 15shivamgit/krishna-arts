import type { EmailMessage, EmailTransport } from "./types";

/** "Kratavo <info@kratavo.com>" -> { name, email }. A bare address has no name. */
export function parseAddress(value: string): { name?: string; email: string } {
  const match = /^\s*(?:"?([^"<]*?)"?\s*)?<([^<>]+)>\s*$/.exec(value);
  if (match?.[2]) {
    const name = match[1]?.trim();
    return name ? { name, email: match[2].trim() } : { email: match[2].trim() };
  }
  return { email: value.trim() };
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  label: string,
) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    // Status only: the response body can echo the message (and so a reset link).
    throw new Error(`${label} rejected the email (HTTP ${response.status})`);
  }
}

export function resendTransport(apiKey: string): EmailTransport {
  return {
    name: "resend",
    async send(message: EmailMessage, from: string) {
      await postJson(
        "https://api.resend.com/emails",
        { authorization: `Bearer ${apiKey}` },
        {
          from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
          ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        },
        "Resend",
      );
    },
  };
}

export function brevoTransport(apiKey: string): EmailTransport {
  return {
    name: "brevo",
    async send(message: EmailMessage, from: string) {
      await postJson(
        "https://api.brevo.com/v3/smtp/email",
        { "api-key": apiKey },
        {
          sender: parseAddress(from),
          to: [{ email: message.to }],
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
          ...(message.replyTo ? { replyTo: { email: message.replyTo } } : {}),
        },
        "Brevo",
      );
    },
  };
}

/**
 * Development transport: prints the email to the terminal so flows (welcome, password reset) can be
 * tried without provider keys. It is never selected in production (env validation requires a real
 * provider there), because it prints reset links.
 */
export const consoleTransport: EmailTransport = {
  name: "console",
  async send(message: EmailMessage, from: string) {
    const line = "-".repeat(64);
    console.warn(
      [
        "",
        line,
        "[email:console] (development only, nothing was sent)",
        `From:    ${from}`,
        `To:      ${message.to}`,
        `Subject: ${message.subject}`,
        line,
        message.text,
        line,
        "",
      ].join("\n"),
    );
  },
};
