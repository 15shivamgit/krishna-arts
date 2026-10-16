import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "@/lib/errors";

// Razorpay, server side (from Kratavo; 05-integrations.md, Razorpay). Three jobs:
//  1. verify the signature the browser sends after a payment (HMAC-SHA256 of `order_id|payment_id`),
//  2. verify the signature on a webhook (HMAC-SHA256 of the raw request body),
//  3. create a Razorpay order for an amount the server computed.
// No SDK: one fetch call and two HMACs. Secrets never reach logs or error messages.

const API_BASE = "https://api.razorpay.com/v1";

function safeEqualHex(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(actual, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function hmacHex(secret: string, message: string | Buffer): string {
  return createHmac("sha256", secret).update(message).digest("hex");
}

/** Browser-reported payment: valid only if signed with our key secret for exactly these ids. */
export function verifyPaymentSignature(input: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!input.signature || !input.razorpayOrderId || !input.razorpayPaymentId) return false;
  const expected = hmacHex(input.keySecret, `${input.razorpayOrderId}|${input.razorpayPaymentId}`);
  return safeEqualHex(expected, input.signature);
}

/** Webhook: the signature covers the raw body bytes, so verify before parsing anything. */
export function verifyWebhookSignature(input: {
  rawBody: string;
  signature: string | null;
  webhookSecret: string;
}): boolean {
  if (!input.signature) return false;
  return safeEqualHex(hmacHex(input.webhookSecret, input.rawBody), input.signature);
}

export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string | null;
  status: string;
}

interface RazorpayErrorBody {
  error?: { code?: string; description?: string };
}

/** Creates a Razorpay order. `amountPaise` is always computed on the server from the stored order. */
export async function createRazorpayOrder(
  credentials: RazorpayCredentials,
  input: { amountPaise: number; receipt: string; notes?: Record<string, string> },
  fetchImpl: typeof fetch = fetch,
): Promise<RazorpayOrder> {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise < 100) {
    // Razorpay's minimum is Rs 1; an order below that can only be a bug.
    throw new AppError("INTERNAL_ERROR", "Invalid payment amount.");
  }

  let response: Response;
  try {
    response = await fetchImpl(`${API_BASE}/orders`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64")}`,
      },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: "INR",
        receipt: input.receipt.slice(0, 40),
        notes: input.notes ?? {},
        payment_capture: 1,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "We could not reach the payment provider. Please try again in a minute.",
    );
  }

  if (!response.ok) {
    // Log the provider's code and description only: never the request (it carries the secret).
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as RazorpayErrorBody;
      if (body.error) detail = `${body.error.code ?? "error"}: ${body.error.description ?? ""}`;
    } catch {
      // Non-JSON error body: the status is enough.
    }
    console.error(`[razorpay] order creation failed (${detail})`);
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "We could not start the payment. Please try again in a minute.",
    );
  }

  const body = (await response.json()) as Partial<RazorpayOrder>;
  if (typeof body.id !== "string" || body.amount !== input.amountPaise) {
    console.error("[razorpay] order creation returned an unexpected response");
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "We could not start the payment. Please try again in a minute.",
    );
  }
  return {
    id: body.id,
    amount: body.amount,
    currency: body.currency ?? "INR",
    receipt: body.receipt ?? null,
    status: body.status ?? "created",
  };
}
