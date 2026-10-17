import type { Prisma } from "@/generated/prisma/client";
import { revalidateDashboard } from "@/lib/cache";
import { isCustomRequestImageUrl } from "@/lib/cloudinary";
import { runTransaction, type TransactionClient } from "@/lib/db-transaction";
import { sendEmail, templateContext } from "@/lib/email";
import {
  customDeclinedAlertEmail,
  customPaymentAlertEmail,
  customPaymentEmail,
  customRequestAlertEmail,
} from "@/lib/email/order-templates";
import { AppError } from "@/lib/errors";
import { formatINR } from "@/lib/money";
import { advanceAmount, type CustomStatus } from "@/lib/order-status";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import type { CustomRequestInput } from "@/lib/validations/custom";
import { paidTotal } from "@/services/admin-custom-requests";
import { getPaymentGateway } from "@/services/payment-gateway";
import { nextSequence } from "@/services/sequences";
import { readAllSettings } from "@/services/settings";

// The customer's side of custom paintings (01-requirements.md, Custom order; docs/tasks/phase-9.md).
// Every query is scoped to the signed-in user: another customer's request number is a 404.
// Flow: REQUESTED -> (admin quote) QUOTED -> accept with a delivery address -> pay the advance ->
// ACCEPTED (set only by the payment confirmation) -> ... READY -> pay the balance -> SHIPPED.
// Payments go through Razorpay and are confirmed by `confirmOnlinePayment` like orders.

const NOT_FOUND = "Custom request not found.";
const INTERNAL = "[internal] ";
/** The balance may be paid any time after the advance; the page asks for it at READY. */
const BALANCE_STATUSES: readonly CustomStatus[] = ["ACCEPTED", "IN_PROGRESS", "READY"];

export interface CustomAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

function siteUrl(): string {
  return templateContext().siteUrl;
}

function accountUrl(requestNumber: string): string {
  return `${siteUrl()}/account/custom-requests/${requestNumber}`;
}

function adminUrl(id: string): string {
  return `${siteUrl()}/admin/custom-requests/${id}`;
}

async function adminEmails(): Promise<string[]> {
  return (await readAllSettings())["notify.adminEmails"];
}

function budgetText(min: number | null, max: number | null): string | null {
  if (min && max) return `${formatINR(min)} to ${formatINR(max)}`;
  if (min) return `from ${formatINR(min)}`;
  if (max) return `up to ${formatINR(max)}`;
  return null;
}

// ---------- Submit ----------

export async function createCustomRequest(
  userId: string,
  input: CustomRequestInput,
  now = new Date(),
): Promise<{ requestNumber: string }> {
  const badImage = input.images.find((url) => !isCustomRequestImageUrl(url));
  if (badImage) {
    throw new AppError("VALIDATION_ERROR", "Upload the reference photos again.", {
      fields: { images: "validation.imagesUpload" },
    });
  }

  // A double tap or a resend after a slow network returns the first request, not a second one.
  const recent = await getPrisma().customRequest.findFirst({
    where: {
      userId,
      description: input.description,
      createdAt: { gt: new Date(now.getTime() - 10 * 60_000) },
    },
    select: { requestNumber: true },
  });
  if (recent) return recent;

  const created = await runTransaction(async (tx) => {
    const requestNumber = await nextSequence(tx, "custom", now);
    return tx.customRequest.create({
      data: {
        requestNumber,
        userId,
        description: input.description,
        size: input.size,
        colors: input.colors,
        budgetMin: input.budgetMin,
        budgetMax: input.budgetMax,
        neededBy: input.neededBy ? new Date(`${input.neededBy}T00:00:00Z`) : null,
        images: { create: input.images.map((url, sortOrder) => ({ url, sortOrder })) },
        history: {
          create: { toStatus: "REQUESTED", note: "Request sent", changedBy: "customer" },
        },
      },
      select: {
        id: true,
        requestNumber: true,
        user: { select: { name: true, email: true, phone: true } },
      },
    });
  });

  revalidateDashboard();
  const ctx = templateContext();
  for (const to of await adminEmails()) {
    await sendEmail(
      customRequestAlertEmail(ctx, {
        to,
        requestNumber: created.requestNumber,
        customer: `${created.user.name} (${created.user.phone ?? created.user.email})`,
        description: input.description,
        budget: budgetText(input.budgetMin, input.budgetMax),
        neededBy: input.neededBy,
        images: input.images.length,
        adminUrl: adminUrl(created.id),
      }),
    );
  }
  return { requestNumber: created.requestNumber };
}

// ---------- Read ----------

export interface CustomerRequestRow {
  requestNumber: string;
  createdAt: string;
  status: CustomStatus;
  description: string;
  image: string | null;
  quotedPrice: number | null;
  /** Something for the customer to do: answer the quote or pay. */
  actionNeeded: boolean;
}

export async function listCustomerRequests(
  userId: string,
  query: { cursor?: string | undefined; limit: number },
): Promise<Page<CustomerRequestRow>> {
  const rows = await getPrisma().customRequest.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      requestNumber: true,
      createdAt: true,
      status: true,
      description: true,
      quotedPrice: true,
      advancePercent: true,
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
      payments: { select: { status: true, amount: true } },
    },
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  return {
    items: page.items.map((row) => ({
      requestNumber: row.requestNumber,
      createdAt: row.createdAt.toISOString(),
      status: row.status,
      description: row.description,
      image: row.images[0]?.url ?? null,
      quotedPrice: row.status === "REQUESTED" ? null : row.quotedPrice,
      actionNeeded:
        row.status === "QUOTED" ||
        (row.status === "READY" && paidTotal(row.payments) < (row.quotedPrice ?? 0)),
    })),
    meta: page.meta,
  };
}

export type CustomPayStage = "advance" | "full" | "balance";

export interface CustomerRequestDetail {
  requestNumber: string;
  createdAt: string;
  status: CustomStatus;
  description: string;
  size: string | null;
  colors: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  neededBy: string | null;
  images: string[];
  quote: {
    price: number;
    advancePercent: number;
    advance: number;
    estimatedDays: number | null;
    message: string | null;
    quotedAt: string | null;
  } | null;
  declineReason: string | null;
  cancelReason: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  address: CustomAddress | null;
  paid: number;
  balanceDue: number;
  payments: { kind: string; status: string; amount: number; paidAt: string | null }[];
  /** Status changes only; internal notes and admin bookkeeping are never shown to customers. */
  timeline: { status: CustomStatus; note: string | null; at: string }[];
  canRespond: boolean;
  /** What the customer can pay now, if anything. */
  due: { stage: CustomPayStage; amount: number } | null;
}

type DueInput = {
  status: CustomStatus;
  quotedPrice: number | null;
  advancePercent: number | null;
  payments: { status: string; amount: number }[];
};

/** Amount payable now: the advance (or full price) while QUOTED, the balance after the advance. */
export function amountDue(request: DueInput): { stage: CustomPayStage; amount: number } | null {
  const price = request.quotedPrice ?? 0;
  if (price <= 0) return null;
  const paid = paidTotal(request.payments);
  if (request.status === "QUOTED") {
    if (paid > 0) return null; // the confirmation moves it to ACCEPTED in the same transaction
    const percent = request.advancePercent ?? 100;
    if (percent >= 100) return { stage: "full", amount: price };
    const advance = advanceAmount(price, percent);
    return advance > 0 ? { stage: "advance", amount: advance } : null;
  }
  if (BALANCE_STATUSES.includes(request.status) && paid < price) {
    return { stage: "balance", amount: price - paid };
  }
  return null;
}

/** Null when the request does not exist or belongs to someone else (the page shows a 404). */
export async function getCustomerRequest(
  userId: string,
  requestNumber: string,
): Promise<CustomerRequestDetail | null> {
  const request = await getPrisma().customRequest.findFirst({
    where: { requestNumber, userId },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      payments: { orderBy: { createdAt: "asc" } },
      history: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  if (!request) return null;
  const paid = paidTotal(request.payments);
  const price = request.quotedPrice ?? 0;
  const quoted = request.status !== "REQUESTED" && request.quotedPrice !== null;
  return {
    requestNumber: request.requestNumber,
    createdAt: request.createdAt.toISOString(),
    status: request.status,
    description: request.description,
    size: request.size,
    colors: request.colors,
    budgetMin: request.budgetMin,
    budgetMax: request.budgetMax,
    neededBy: request.neededBy ? request.neededBy.toISOString().slice(0, 10) : null,
    images: request.images.map((image) => image.url),
    quote: quoted
      ? {
          price,
          advancePercent: request.advancePercent ?? 100,
          advance:
            (request.advancePercent ?? 100) >= 100
              ? price
              : advanceAmount(price, request.advancePercent ?? 0),
          estimatedDays: request.estimatedDays,
          message: request.adminMessage,
          quotedAt: request.quotedAt?.toISOString() ?? null,
        }
      : null,
    declineReason: request.declineReason,
    cancelReason: request.status === "CANCELLED" ? request.cancelReason : null,
    courierName: request.courierName,
    trackingNumber: request.trackingNumber,
    address: (request.addressSnapshot as CustomAddress | null) ?? null,
    paid,
    balanceDue: Math.max(price - paid, 0),
    payments: request.payments
      .filter((payment) => payment.status === "PAID" || payment.status === "REFUNDED")
      .map((payment) => ({
        kind: payment.kind,
        status: payment.status,
        amount: payment.amount,
        paidAt: payment.paidAt?.toISOString() ?? null,
      })),
    timeline: request.history
      .filter((entry) => entry.fromStatus !== entry.toStatus && !entry.note?.startsWith(INTERNAL))
      .map((entry) => ({
        status: entry.toStatus,
        // Only the reason for a decline or a cancellation is shown, never admin notes.
        note: entry.toStatus === "DECLINED" || entry.toStatus === "CANCELLED" ? entry.note : null,
        at: entry.createdAt.toISOString(),
      })),
    canRespond: request.status === "QUOTED",
    due: amountDue(request),
  };
}

async function ownedRequest(userId: string, requestNumber: string) {
  const request = await getPrisma().customRequest.findFirst({
    where: { requestNumber, userId },
    select: {
      id: true,
      status: true,
      quotedPrice: true,
      advancePercent: true,
      payments: { select: { status: true, amount: true } },
    },
  });
  if (!request) throw new AppError("NOT_FOUND", NOT_FOUND);
  return request;
}

// ---------- Accept or decline ----------

export async function respondToQuote(
  userId: string,
  requestNumber: string,
  input: { accept: true; addressId: string } | { accept: false; reason?: string | undefined },
): Promise<{ status: CustomStatus; due: { stage: CustomPayStage; amount: number } | null }> {
  const request = await ownedRequest(userId, requestNumber);
  if (request.status !== "QUOTED") {
    throw new AppError("CONFLICT", "This quote can no longer be answered. Please reload the page.");
  }

  if (!input.accept) {
    const reason = input.reason?.trim() || null;
    const result = await runTransaction(async (tx) => {
      const updated = await tx.customRequest.updateMany({
        where: { id: request.id, status: "QUOTED" },
        data: { status: "DECLINED", declineReason: reason },
      });
      if (updated.count === 0) {
        throw new AppError(
          "CONFLICT",
          "This request changed a moment ago. Please reload the page.",
        );
      }
      await tx.payment.updateMany({
        where: { customRequestId: request.id, status: "PENDING" },
        data: { status: "FAILED", failureReason: "Quote declined" },
      });
      await tx.customRequestHistory.create({
        data: {
          requestId: request.id,
          fromStatus: "QUOTED",
          toStatus: "DECLINED",
          note: reason
            ? `Declined by the customer: ${reason}`.slice(0, 500)
            : "Declined by the customer",
          changedBy: "customer",
        },
      });
      return tx.customRequest.findUniqueOrThrow({
        where: { id: request.id },
        select: { user: { select: { name: true } } },
      });
    });
    revalidateDashboard();
    const ctx = templateContext();
    for (const to of await adminEmails()) {
      await sendEmail(
        customDeclinedAlertEmail(ctx, {
          to,
          requestNumber,
          customer: result.user.name,
          reason,
          adminUrl: adminUrl(request.id),
        }),
      );
    }
    return { status: "DECLINED", due: null };
  }

  const address = await getPrisma().address.findFirst({
    where: { id: input.addressId, userId },
  });
  if (!address) throw new AppError("NOT_FOUND", "Choose a delivery address.");
  const snapshot: CustomAddress = {
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    country: address.country,
  };
  const due = amountDue(request);

  return runTransaction(async (tx) => {
    // A quote with no advance (0%) is accepted at once; otherwise the payment accepts it.
    const acceptNow = due === null;
    const updated = await tx.customRequest.updateMany({
      where: { id: request.id, status: "QUOTED", quotedPrice: request.quotedPrice },
      data: {
        addressSnapshot: snapshot as unknown as Prisma.InputJsonValue,
        ...(acceptNow ? { status: "ACCEPTED", acceptedAt: new Date() } : {}),
      },
    });
    if (updated.count === 0) {
      throw new AppError("CONFLICT", "The quote changed a moment ago. Please reload the page.");
    }
    if (acceptNow) {
      await tx.customRequestHistory.create({
        data: {
          requestId: request.id,
          fromStatus: "QUOTED",
          toStatus: "ACCEPTED",
          note: "Quote accepted (no advance needed)",
          changedBy: "customer",
        },
      });
    }
    return { status: acceptNow ? "ACCEPTED" : "QUOTED", due };
  });
}

// ---------- Pay ----------

export interface CustomPaymentStart {
  requestNumber: string;
  stage: CustomPayStage;
  razorpayOrderId: string;
  amount: number;
  key: string;
  prefill: { name: string; email: string; phone: string };
}

/**
 * Opens a Razorpay order for what is due now (advance, full price or balance). The amount is
 * computed here from the stored quote and payments; `expectedAmount` is only a guard against a
 * quote edited while the page was open. An earlier unfinished attempt is replaced.
 */
export async function startCustomPayment(
  userId: string,
  requestNumber: string,
  expectedAmount: number,
): Promise<CustomPaymentStart> {
  const gateway = getPaymentGateway();
  if (!gateway.isConfigured()) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Online payment is not set up yet. Please contact us on WhatsApp to pay.",
    );
  }
  const request = await getPrisma().customRequest.findFirst({
    where: { requestNumber, userId },
    select: {
      id: true,
      status: true,
      quotedPrice: true,
      advancePercent: true,
      addressSnapshot: true,
      payments: { select: { status: true, amount: true } },
      user: { select: { name: true, email: true, phone: true } },
    },
  });
  if (!request) throw new AppError("NOT_FOUND", NOT_FOUND);
  const due = amountDue(request);
  if (!due) {
    throw new AppError(
      "CONFLICT",
      paidTotal(request.payments) >= (request.quotedPrice ?? 0) && (request.quotedPrice ?? 0) > 0
        ? "This painting is already fully paid."
        : "Nothing needs to be paid right now. Please reload the page.",
    );
  }
  if (request.status === "QUOTED" && !request.addressSnapshot) {
    throw new AppError("CONFLICT", "Accept the quote and choose a delivery address first.");
  }
  if (due.amount !== expectedAmount) {
    throw new AppError(
      "CONFLICT",
      "The amount changed (the quote was updated). Please check the new amount and pay again.",
      { fields: { expectedAmount: String(due.amount) } },
    );
  }

  const gatewayOrder = await gateway.createOrder({
    amountPaise: due.amount,
    receipt: requestNumber,
    notes: { customRequest: requestNumber, stage: due.stage },
  });
  await runTransaction(async (tx) => {
    // Locks the row and proves nothing changed since the amount was computed.
    const still = await tx.customRequest.updateMany({
      where: { id: request.id, status: request.status, quotedPrice: request.quotedPrice },
      data: { updatedAt: new Date() },
    });
    const paidNow = paidTotal(
      await tx.payment.findMany({
        where: { customRequestId: request.id },
        select: { status: true, amount: true },
      }),
    );
    if (still.count === 0 || paidNow !== paidTotal(request.payments)) {
      throw new AppError("CONFLICT", "This request changed a moment ago. Please reload the page.");
    }
    await tx.payment.updateMany({
      where: { customRequestId: request.id, status: "PENDING" },
      data: { status: "FAILED", failureReason: "Replaced by a new payment attempt" },
    });
    await tx.payment.create({
      data: {
        customRequestId: request.id,
        kind: due.stage === "advance" ? "ADVANCE" : due.stage === "full" ? "FULL" : "BALANCE",
        status: "PENDING",
        amount: due.amount,
        razorpayOrderId: gatewayOrder.id,
      },
    });
  });

  const address = request.addressSnapshot as CustomAddress | null;
  return {
    requestNumber,
    stage: due.stage,
    razorpayOrderId: gatewayOrder.id,
    amount: due.amount,
    key: gatewayOrder.keyId,
    prefill: {
      name: request.user.name,
      email: request.user.email,
      phone: request.user.phone ?? address?.phone ?? "",
    },
  };
}

export type CustomConfirmOutcome = {
  kind: "confirmed" | "already-paid" | "paid-after-cancel";
  target: "custom";
  requestNumber: string;
  requestId: string;
  paymentId: string;
};

/**
 * Inside `confirmOnlinePayment`'s transaction, after the amount check: marks the payment paid
 * once. The advance (or full price) moves QUOTED -> ACCEPTED; a balance only adds money. Money
 * arriving for a closed request, or more than the price, is kept and the admin is told to refund.
 */
export async function confirmCustomPaymentTx(
  tx: TransactionClient,
  payment: { id: string; customRequestId: string; kind: string; amount: number },
  razorpayPaymentId: string,
  now: Date,
): Promise<CustomConfirmOutcome> {
  const marked = await tx.payment.updateMany({
    where: { id: payment.id, status: { not: "PAID" } },
    data: { status: "PAID", razorpayPaymentId, failureReason: null, paidAt: now },
  });
  const request = await tx.customRequest.findUniqueOrThrow({
    where: { id: payment.customRequestId },
    select: {
      requestNumber: true,
      status: true,
      quotedPrice: true,
      payments: { select: { id: true, status: true, amount: true } },
    },
  });
  const base = {
    target: "custom" as const,
    requestNumber: request.requestNumber,
    requestId: payment.customRequestId,
    paymentId: payment.id,
  };
  if (marked.count === 0) return { kind: "already-paid", ...base };

  await tx.payment.updateMany({
    where: { customRequestId: payment.customRequestId, status: "PENDING" },
    data: { status: "FAILED", failureReason: "Another payment attempt succeeded" },
  });
  const rupees = formatINR(payment.amount);
  const note = (text: string, status: CustomStatus = request.status) =>
    tx.customRequestHistory.create({
      data: {
        requestId: payment.customRequestId,
        fromStatus: status,
        toStatus: status,
        note: text.slice(0, 500),
        changedBy: "system",
      },
    });

  if (request.status === "CANCELLED" || request.status === "DECLINED") {
    await note(
      `${INTERNAL}Payment of ${rupees} received after the request was closed. Refund it in the Razorpay dashboard.`,
    );
    return { kind: "paid-after-cancel", ...base };
  }

  const price = request.quotedPrice ?? 0;
  const paid = paidTotal(request.payments);
  if (request.status === "QUOTED") {
    const accepted = await tx.customRequest.updateMany({
      where: { id: payment.customRequestId, status: "QUOTED" },
      data: { status: "ACCEPTED", acceptedAt: now },
    });
    if (accepted.count > 0) {
      await tx.customRequestHistory.create({
        data: {
          requestId: payment.customRequestId,
          fromStatus: "QUOTED",
          toStatus: "ACCEPTED",
          note:
            payment.kind === "FULL"
              ? `Full price paid online (${rupees})`
              : `Advance paid online (${rupees})`,
          changedBy: "system",
        },
      });
    }
  } else {
    await note(`Payment received online: ${rupees}`);
  }
  if (price > 0 && paid > price) {
    await note(
      `${INTERNAL}The customer has paid ${formatINR(paid - price)} more than the price (two payments went through). Refund the extra in the Razorpay dashboard.`,
    );
  }
  return { kind: "confirmed", ...base };
}

/** Customer receipt and admin alert after a confirmed payment. sendEmail never throws. */
export async function sendCustomPaymentEmails(requestId: string, paymentId: string): Promise<void> {
  const request = await getPrisma().customRequest.findUnique({
    where: { id: requestId },
    select: {
      requestNumber: true,
      quotedPrice: true,
      estimatedDays: true,
      user: { select: { name: true, email: true } },
      payments: { select: { id: true, status: true, amount: true, kind: true } },
    },
  });
  const payment = request?.payments.find((item) => item.id === paymentId);
  if (!request || !payment) return;
  const ctx = templateContext();
  const paid = paidTotal(request.payments);
  const price = request.quotedPrice ?? 0;
  const started = payment.kind !== "BALANCE";
  await sendEmail(
    customPaymentEmail(ctx, {
      to: request.user.email,
      name: request.user.name,
      requestNumber: request.requestNumber,
      amount: payment.amount,
      paid,
      price,
      started,
      estimatedDays: request.estimatedDays,
      accountUrl: accountUrl(request.requestNumber),
    }),
  );
  for (const to of await adminEmails()) {
    await sendEmail(
      customPaymentAlertEmail(ctx, {
        to,
        requestNumber: request.requestNumber,
        customer: request.user.name,
        amount: payment.amount,
        paid,
        price,
        note: started
          ? "The advance is paid: you can start the painting."
          : paid >= price
            ? "Fully paid: you can ship it."
            : "",
        adminUrl: adminUrl(requestId),
      }),
    );
  }
}
