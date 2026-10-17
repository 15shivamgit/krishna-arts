import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { revalidateDashboard, revalidatePaintings } from "@/lib/cache";
import { isUniqueViolation } from "@/lib/db-errors";
import { runTransaction } from "@/lib/db-transaction";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { verifyPaymentSignature, verifyWebhookSignature } from "@/lib/razorpay";
import { removeOrderedItems } from "@/services/cart";
import {
  confirmCustomPaymentTx,
  sendCustomPaymentEmails,
  type CustomConfirmOutcome,
} from "@/services/custom-requests";
import { sendOrderPlacedEmails } from "@/services/order-emails";

// Online payments after the order exists (from Kratavo; 02-architecture.md, Payment safety
// rules). Two entry points complete a payment and both end in `confirmOnlinePayment`, which is
// safe to run any number of times:
//   - the browser calls /verify with Razorpay's signed result,
//   - Razorpay calls the webhook (works even if the customer closed the tab).
// The browser can never mark an order paid by itself.

export type OrderConfirmOutcome = {
  kind: "confirmed" | "already-paid" | "paid-after-cancel";
  target: "order";
  orderNumber: string;
  orderId: string;
};

/** Orders and custom-request payments (advance, full or balance) share one confirmation. */
export type ConfirmOutcome = OrderConfirmOutcome | CustomConfirmOutcome;

/** The order or request number the customer knows the payment by. */
export function outcomeNumber(outcome: ConfirmOutcome): string {
  return outcome.target === "order" ? outcome.orderNumber : outcome.requestNumber;
}

/**
 * Marks the payment paid and the order PLACED (or the custom request ACCEPTED, see
 * `confirmCustomPaymentTx`), exactly once:
 *  - unknown Razorpay order: NOT_FOUND
 *  - amount differs from the stored payment: refused and logged, nothing is marked paid
 *  - already paid: "already-paid" (a webhook and the browser racing is harmless)
 *  - an attempt recorded FAILED earlier that later succeeds is accepted
 *  - an order cancelled meanwhile (the 30 minute job): the money is recorded as received, the
 *    order stays CANCELLED and the history tells the admin to refund by hand
 */
export async function confirmOnlinePayment(input: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  /** Paise, as Razorpay reports it (webhook) or as we stored it (verified browser result). */
  amount: number;
  now?: Date;
}): Promise<ConfirmOutcome> {
  const now = input.now ?? new Date();
  let outcome: ConfirmOutcome;
  try {
    outcome = await runTransaction(async (tx): Promise<ConfirmOutcome> => {
      const payment = await tx.payment.findUnique({
        where: { razorpayOrderId: input.razorpayOrderId },
        include: { order: { select: { id: true, orderNumber: true, status: true, userId: true } } },
      });
      if (!payment || (!payment.order && !payment.customRequestId)) {
        throw new AppError("NOT_FOUND", "We could not find that payment.");
      }
      if (payment.amount !== input.amount && payment.status !== "PAID") {
        console.error(
          `[payments] amount mismatch for payment ${payment.id}: expected ${payment.amount}, got ${input.amount}`,
        );
        throw new AppError("PAYMENT_FAILED", "The payment amount did not match the order.");
      }
      if (payment.customRequestId) {
        return confirmCustomPaymentTx(
          tx,
          { ...payment, customRequestId: payment.customRequestId },
          input.razorpayPaymentId,
          now,
        );
      }
      const order = payment.order!;
      const base = { target: "order" as const, orderNumber: order.orderNumber, orderId: order.id };
      if (payment.status === "PAID") return { kind: "already-paid", ...base };

      const paid = {
        status: "PAID" as const,
        razorpayPaymentId: input.razorpayPaymentId,
        failureReason: null,
        paidAt: now,
      };

      if (order.status === "CANCELLED") {
        await tx.payment.update({ where: { id: payment.id }, data: paid });
        await tx.order.update({ where: { id: base.orderId }, data: { paymentStatus: "PAID" } });
        await tx.orderStatusHistory.create({
          data: {
            orderId: base.orderId,
            fromStatus: "CANCELLED",
            toStatus: "CANCELLED",
            note: "[internal] Payment received after the order was cancelled (not paid in 30 minutes). Refund the customer in Razorpay, then press Mark refunded.",
            changedBy: "system",
          },
        });
        return { kind: "paid-after-cancel", ...base };
      }

      // Conditional: only a PENDING order becomes PLACED, so this happens once.
      const placed = await tx.order.updateMany({
        where: { id: base.orderId, status: "PENDING" },
        data: { status: "PLACED", paymentStatus: "PAID", placedAt: now },
      });
      await tx.payment.update({ where: { id: payment.id }, data: paid });
      if (placed.count === 0) return { kind: "already-paid", ...base };
      await tx.payment.updateMany({
        where: { orderId: base.orderId, status: "PENDING", id: { not: payment.id } },
        data: { status: "FAILED", failureReason: "Another payment attempt succeeded" },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: base.orderId,
          fromStatus: "PENDING",
          toStatus: "PLACED",
          note: "Payment received online",
          changedBy: "system",
        },
      });
      await removeOrderedItems(tx, base.orderId, order.userId);
      return { kind: "confirmed", ...base };
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("PAYMENT_FAILED", "This payment was already used for another order.");
    }
    throw error;
  }

  if (outcome.kind !== "already-paid") revalidateDashboard();
  if (outcome.target === "custom") {
    if (outcome.kind === "confirmed") {
      await sendCustomPaymentEmails(outcome.requestId, outcome.paymentId).catch(
        (error: unknown) => {
          console.error(
            "[payments] custom payment emails failed",
            error instanceof Error ? error.message : error,
          );
        },
      );
    }
    return outcome;
  }
  if (outcome.kind === "confirmed") {
    // Sold paintings must show as sold on the store at once.
    const items = await getPrisma().orderItem.findMany({
      where: { orderId: outcome.orderId },
      select: { slugSnapshot: true },
    });
    revalidatePaintings(items.map((item) => item.slugSnapshot));
    await sendOrderPlacedEmails(outcome.orderId).catch((error: unknown) => {
      console.error(
        "[payments] order emails failed",
        error instanceof Error ? error.message : error,
      );
    });
  }
  return outcome;
}

/** Informational: moves a PENDING attempt to FAILED; never touches the order ("Pay now" still works). */
export async function recordPaymentFailure(input: {
  razorpayOrderId: string;
  reason: string;
}): Promise<{ recorded: boolean }> {
  const result = await getPrisma().payment.updateMany({
    where: { razorpayOrderId: input.razorpayOrderId, status: "PENDING" },
    data: {
      status: "FAILED",
      failureReason: input.reason.trim().slice(0, 200) || "Payment was not completed",
    },
  });
  return { recorded: result.count > 0 };
}

/** The browser's signed result: valid only for exactly this order id and payment id. */
export async function verifyBrowserPayment(
  input: { razorpayOrderId: string; razorpayPaymentId: string; signature: string },
  userId: string,
): Promise<ConfirmOutcome> {
  const env = getEnv();
  if (!env.RAZORPAY_KEY_SECRET)
    throw new AppError("SERVICE_UNAVAILABLE", "Online payment is not set up yet.");
  const valid = verifyPaymentSignature({
    razorpayOrderId: input.razorpayOrderId,
    razorpayPaymentId: input.razorpayPaymentId,
    signature: input.signature,
    keySecret: env.RAZORPAY_KEY_SECRET,
  });
  if (!valid) {
    console.error(`[payments] invalid signature for Razorpay order ${input.razorpayOrderId}`);
    throw new AppError("PAYMENT_FAILED", "We could not verify this payment.");
  }
  // The amount is not in the browser's payload: it comes from our record. A valid signature
  // proves Razorpay confirmed this order id and payment id.
  const payment = await getPrisma().payment.findUnique({
    where: { razorpayOrderId: input.razorpayOrderId },
    select: {
      amount: true,
      order: { select: { userId: true } },
      customRequest: { select: { userId: true } },
    },
  });
  const owner = payment?.order?.userId ?? payment?.customRequest?.userId;
  if (!payment || owner !== userId)
    throw new AppError("NOT_FOUND", "We could not find that payment.");
  return confirmOnlinePayment({
    razorpayOrderId: input.razorpayOrderId,
    razorpayPaymentId: input.razorpayPaymentId,
    amount: payment.amount,
  });
}

interface WebhookPaymentEntity {
  id?: unknown;
  order_id?: unknown;
  amount?: unknown;
  currency?: unknown;
  error_description?: unknown;
}

export type WebhookResult = { status: "processed" | "duplicate" | "ignored"; event: string };

const HANDLED_EVENTS = new Set(["payment.captured", "order.paid", "payment.failed"]);

/**
 * One webhook delivery. The signature is checked on the raw body before anything is parsed;
 * `WebhookEvent.eventId` (unique) makes a redelivery harmless; payloads are stored, never logged.
 */
export async function processRazorpayWebhook(input: {
  rawBody: string;
  signature: string | null;
  eventId: string | null;
}): Promise<WebhookResult> {
  const env = getEnv();
  if (!env.RAZORPAY_WEBHOOK_SECRET)
    throw new AppError("SERVICE_UNAVAILABLE", "Webhook is not configured.");
  if (
    !verifyWebhookSignature({
      rawBody: input.rawBody,
      signature: input.signature,
      webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
    })
  ) {
    console.error("[payments] webhook rejected: invalid signature");
    throw new AppError("PAYMENT_FAILED", "Invalid signature.", { status: 400 });
  }

  let body: { event?: unknown; payload?: { payment?: { entity?: WebhookPaymentEntity } } };
  try {
    body = JSON.parse(input.rawBody) as typeof body;
  } catch {
    throw new AppError("BAD_REQUEST", "Invalid payload.");
  }
  const event = typeof body.event === "string" ? body.event : "unknown";
  const entity = body.payload?.payment?.entity;
  const eventId = (
    input.eventId?.trim() || `body:${createHash("sha256").update(input.rawBody).digest("hex")}`
  ).slice(0, 100);

  const prisma = getPrisma();
  try {
    await prisma.webhookEvent.create({
      data: { eventId, eventType: event.slice(0, 60), payload: body as Prisma.InputJsonValue },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await prisma.webhookEvent.findUnique({ where: { eventId } });
    if (existing?.processedAt) return { status: "duplicate", event };
    // Seen but never finished (the server stopped half way): process it now.
  }
  const finish = () =>
    prisma.webhookEvent.update({ where: { eventId }, data: { processedAt: new Date() } });

  const razorpayOrderId = typeof entity?.order_id === "string" ? entity.order_id : null;
  const razorpayPaymentId = typeof entity?.id === "string" ? entity.id : null;
  if (!HANDLED_EVENTS.has(event) || !razorpayOrderId || !razorpayPaymentId) {
    await finish();
    return { status: "ignored", event };
  }

  if (event === "payment.failed") {
    await recordPaymentFailure({
      razorpayOrderId,
      reason:
        typeof entity?.error_description === "string" ? entity.error_description : "Payment failed",
    });
    await finish();
    return { status: "processed", event };
  }

  // A payment in another currency can never match an INR order, whatever its amount says.
  const amount =
    typeof entity?.amount === "number" &&
    (entity.currency === undefined || entity.currency === "INR")
      ? entity.amount
      : null;
  if (amount === null) {
    await finish();
    return { status: "ignored", event };
  }
  try {
    await confirmOnlinePayment({ razorpayOrderId, razorpayPaymentId, amount });
  } catch (error) {
    // Not ours (another site on the same account) or a wrong amount: retrying cannot help, so
    // acknowledge it; the stored event stays for review. Anything else: Razorpay redelivers.
    if (
      error instanceof AppError &&
      (error.code === "NOT_FOUND" || error.code === "PAYMENT_FAILED")
    ) {
      await finish();
      return { status: "ignored", event };
    }
    throw error;
  }
  await finish();
  return { status: "processed", event };
}
