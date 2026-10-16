import type { Prisma } from "@/generated/prisma/client";
import { runTransaction } from "@/lib/db-transaction";
import { sendEmail, templateContext } from "@/lib/email";
import { customStatusEmail, quoteEmail } from "@/lib/email/order-templates";
import { AppError } from "@/lib/errors";
import {
  advanceAmount,
  canMoveCustom,
  canQuote,
  CUSTOM_STATUS_LABELS,
  isCustomCancellable,
  type CustomStatus,
} from "@/lib/order-status";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import type { AdminCustomQuery } from "@/lib/validations/orders";
import { actorLabel } from "@/services/admin-orders";

// Admin side of custom painting requests (06-admin-module.md, module 3). Same conditional-update
// rule as orders. Money is paise; "paid" counts PAID payments only (refunded ones are excluded).

const CHANGED_ELSEWHERE = "Someone else changed this request. Reload the page to see it.";
const NOT_FOUND = "This custom request does not exist.";
const INTERNAL = "[internal] ";

export interface AdminCustomRow {
  id: string;
  requestNumber: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  budgetMin: number | null;
  budgetMax: number | null;
  neededBy: string | null;
  quotedPrice: number | null;
  status: CustomStatus;
}

export interface AdminCustomDetail extends AdminCustomRow {
  customerPhone: string | null;
  description: string;
  size: string | null;
  colors: string | null;
  advancePercent: number | null;
  estimatedDays: number | null;
  adminMessage: string | null;
  declineReason: string | null;
  cancelReason: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  images: string[];
  /** Chosen by the customer when accepting the quote. */
  address: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    pincode: string;
    country: string;
  } | null;
  paid: number;
  balanceDue: number;
  fullyPaid: boolean;
  payments: {
    id: string;
    kind: string;
    status: string;
    amount: number;
    razorpayPaymentId: string | null;
    paidAt: string | null;
  }[];
  history: {
    id: string;
    fromStatus: CustomStatus | null;
    toStatus: CustomStatus;
    note: string | null;
    internal: boolean;
    by: string;
    createdAt: string;
  }[];
}

export function adminCustomWhere(
  query: Omit<AdminCustomQuery, "cursor" | "limit">,
): Prisma.CustomRequestWhereInput {
  const where: Prisma.CustomRequestWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { requestNumber: { contains: query.search.toUpperCase() } },
      { user: { name: { contains: query.search } } },
      { user: { email: { contains: query.search.toLowerCase() } } },
    ];
  }
  return where;
}

const rowSelect = {
  id: true,
  requestNumber: true,
  createdAt: true,
  budgetMin: true,
  budgetMax: true,
  neededBy: true,
  quotedPrice: true,
  status: true,
  user: { select: { name: true, email: true } },
} satisfies Prisma.CustomRequestSelect;

function toRow(row: Prisma.CustomRequestGetPayload<{ select: typeof rowSelect }>): AdminCustomRow {
  return {
    id: row.id,
    requestNumber: row.requestNumber,
    createdAt: row.createdAt.toISOString(),
    customerName: row.user.name,
    customerEmail: row.user.email,
    budgetMin: row.budgetMin,
    budgetMax: row.budgetMax,
    neededBy: row.neededBy ? row.neededBy.toISOString().slice(0, 10) : null,
    quotedPrice: row.quotedPrice,
    status: row.status,
  };
}

export async function listAdminCustomRequests(
  query: AdminCustomQuery,
): Promise<Page<AdminCustomRow>> {
  const rows = await getPrisma().customRequest.findMany({
    where: adminCustomWhere(query),
    select: rowSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  return { items: page.items.map(toRow), meta: page.meta };
}

export function paidTotal(payments: { status: string; amount: number }[]): number {
  return payments
    .filter((payment) => payment.status === "PAID")
    .reduce((sum, p) => sum + p.amount, 0);
}

export async function getAdminCustomRequest(id: string): Promise<AdminCustomDetail> {
  const request = await getPrisma().customRequest.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      images: { orderBy: { sortOrder: "asc" } },
      payments: { orderBy: { createdAt: "asc" } },
      history: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  if (!request) throw new AppError("NOT_FOUND", NOT_FOUND);
  const userIds = request.history
    .map((entry) => entry.changedBy)
    .filter((id): id is string => Boolean(id) && /^c[a-z0-9]{20,}$/.test(id!));
  const users = userIds.length
    ? await getPrisma().user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      })
    : [];
  const names = new Map(users.map((user) => [user.id, user.name]));
  const paid = paidTotal(request.payments);
  const price = request.quotedPrice ?? 0;

  return {
    ...toRow(request),
    customerPhone: request.user.phone,
    description: request.description,
    size: request.size,
    colors: request.colors,
    advancePercent: request.advancePercent,
    estimatedDays: request.estimatedDays,
    adminMessage: request.adminMessage,
    declineReason: request.declineReason,
    cancelReason: request.cancelReason,
    courierName: request.courierName,
    trackingNumber: request.trackingNumber,
    images: request.images.map((image) => image.url),
    address: (request.addressSnapshot as AdminCustomDetail["address"]) ?? null,
    paid,
    balanceDue: Math.max(price - paid, 0),
    fullyPaid: price > 0 && paid >= price,
    payments: request.payments.map((payment) => ({
      id: payment.id,
      kind: payment.kind,
      status: payment.status,
      amount: payment.amount,
      razorpayPaymentId: payment.razorpayPaymentId,
      paidAt: payment.paidAt?.toISOString() ?? null,
    })),
    history: request.history.map((entry) => ({
      id: entry.id,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      note: entry.note?.startsWith(INTERNAL) ? entry.note.slice(INTERNAL.length) : entry.note,
      internal: entry.note?.startsWith(INTERNAL) ?? false,
      by: actorLabel(entry.changedBy, names),
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

function accountUrl(requestNumber: string): string {
  return `${templateContext().siteUrl}/account/custom-requests/${requestNumber}`;
}

/** Sends (REQUESTED) or edits (QUOTED) the quote; the customer gets an email either way. */
export async function sendQuote(
  id: string,
  input: {
    quotedPrice: number;
    advancePercent: number;
    estimatedDays: number;
    message: string | null;
  },
  adminId: string,
): Promise<void> {
  const result = await runTransaction(async (tx) => {
    const current = await tx.customRequest.findUnique({
      where: { id },
      select: { status: true, requestNumber: true, user: { select: { name: true, email: true } } },
    });
    if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
    if (!canQuote(current.status)) {
      throw new AppError(
        "CONFLICT",
        `The quote cannot be changed now: the request is "${CUSTOM_STATUS_LABELS[current.status]}".`,
      );
    }
    const updated = await tx.customRequest.updateMany({
      where: { id, status: current.status },
      data: {
        status: "QUOTED",
        quotedPrice: input.quotedPrice,
        advancePercent: input.advancePercent,
        estimatedDays: input.estimatedDays,
        adminMessage: input.message,
        quotedAt: new Date(),
      },
    });
    if (updated.count === 0) throw new AppError("CONFLICT", CHANGED_ELSEWHERE);
    // An unfinished payment for the old amount is closed; the customer pays the new amount. If
    // Razorpay still completes the old one, the money counts towards the new price.
    await tx.payment.updateMany({
      where: { customRequestId: id, status: "PENDING" },
      data: { status: "FAILED", failureReason: "The quote was changed" },
    });
    await tx.customRequestHistory.create({
      data: {
        requestId: id,
        fromStatus: current.status,
        toStatus: "QUOTED",
        note: current.status === "QUOTED" ? "Quote updated" : "Quote sent",
        changedBy: adminId,
      },
    });
    return { ...current, updated: current.status === "QUOTED" };
  });

  await sendEmail(
    quoteEmail(templateContext(), {
      to: result.user.email,
      name: result.user.name,
      requestNumber: result.requestNumber,
      quotedPrice: input.quotedPrice,
      advance: advanceAmount(input.quotedPrice, input.advancePercent),
      estimatedDays: input.estimatedDays,
      message: input.message,
      updated: result.updated,
      accountUrl: accountUrl(result.requestNumber),
    }),
  );
}

export async function changeCustomStatus(
  id: string,
  input: {
    from: CustomStatus;
    to: CustomStatus;
    courierName: string | null;
    trackingNumber: string | null;
    note: string | null;
  },
  adminId: string,
): Promise<void> {
  if (input.to === "SHIPPED" && (!input.courierName || !input.trackingNumber)) {
    throw new AppError("VALIDATION_ERROR", "Enter the courier name and the tracking number.", {
      fields: {
        ...(input.courierName ? {} : { courierName: "Enter the courier name." }),
        ...(input.trackingNumber ? {} : { trackingNumber: "Enter the tracking number." }),
      },
    });
  }

  const result = await runTransaction(async (tx) => {
    const current = await tx.customRequest.findUnique({
      where: { id },
      select: {
        requestNumber: true,
        quotedPrice: true,
        user: { select: { name: true, email: true } },
        payments: { select: { status: true, amount: true } },
      },
    });
    if (!current) throw new AppError("NOT_FOUND", NOT_FOUND);
    const paid = paidTotal(current.payments);
    const fullyPaid = (current.quotedPrice ?? 0) > 0 && paid >= (current.quotedPrice ?? 0);
    if (!canMoveCustom(input.from, input.to, fullyPaid)) {
      const needsPayment = (input.to === "SHIPPED" || input.to === "DELIVERED") && !fullyPaid;
      throw new AppError(
        "CONFLICT",
        needsPayment
          ? "The customer has not paid the full price yet. Ask them to pay the balance first."
          : `A request that is "${CUSTOM_STATUS_LABELS[input.from]}" cannot be moved to "${CUSTOM_STATUS_LABELS[input.to]}".`,
      );
    }
    const now = new Date();
    const updated = await tx.customRequest.updateMany({
      where: { id, status: input.from },
      data: {
        status: input.to,
        ...(input.to === "SHIPPED" ? { shippedAt: now } : {}),
        ...(input.to === "DELIVERED" ? { deliveredAt: now } : {}),
        ...(input.courierName ? { courierName: input.courierName } : {}),
        ...(input.trackingNumber ? { trackingNumber: input.trackingNumber } : {}),
      },
    });
    if (updated.count === 0) throw new AppError("CONFLICT", CHANGED_ELSEWHERE);
    await tx.customRequestHistory.create({
      data: {
        requestId: id,
        fromStatus: input.from,
        toStatus: input.to,
        note: input.note,
        changedBy: adminId,
      },
    });
    return { ...current, balanceDue: Math.max((current.quotedPrice ?? 0) - paid, 0) };
  });

  if (input.to !== "ACCEPTED") {
    await sendEmail(
      customStatusEmail(templateContext(), {
        to: result.user.email,
        name: result.user.name,
        requestNumber: result.requestNumber,
        status: input.to as "IN_PROGRESS" | "READY" | "SHIPPED" | "DELIVERED",
        balanceDue: result.balanceDue,
        courierName: input.courierName,
        trackingNumber: input.trackingNumber,
        accountUrl: accountUrl(result.requestNumber),
      }),
    );
  }
}

export async function cancelCustomRequest(
  id: string,
  input: { from: CustomStatus; reason: string },
  adminId: string,
): Promise<{ paid: number }> {
  if (!isCustomCancellable(input.from)) {
    throw new AppError(
      "CONFLICT",
      "A request that is shipped, delivered or already closed cannot be cancelled.",
    );
  }
  const result = await runTransaction(async (tx) => {
    const updated = await tx.customRequest.updateMany({
      where: { id, status: input.from },
      data: { status: "CANCELLED", cancelReason: input.reason },
    });
    if (updated.count === 0) {
      const exists = await tx.customRequest.count({ where: { id } });
      throw new AppError(exists ? "CONFLICT" : "NOT_FOUND", exists ? CHANGED_ELSEWHERE : NOT_FOUND);
    }
    const request = await tx.customRequest.findUniqueOrThrow({
      where: { id },
      select: {
        requestNumber: true,
        user: { select: { name: true, email: true } },
        payments: { select: { status: true, amount: true } },
      },
    });
    const paid = paidTotal(request.payments);
    await tx.customRequestHistory.create({
      data: {
        requestId: id,
        fromStatus: input.from,
        toStatus: "CANCELLED",
        note: input.reason,
        changedBy: adminId,
      },
    });
    if (paid > 0) {
      await tx.customRequestHistory.create({
        data: {
          requestId: id,
          fromStatus: "CANCELLED",
          toStatus: "CANCELLED",
          note: `${INTERNAL}Customer had paid ${paid / 100} rupees: refund it in the Razorpay dashboard.`,
          changedBy: adminId,
        },
      });
    }
    return { ...request, paid };
  });

  await sendEmail(
    customStatusEmail(templateContext(), {
      to: result.user.email,
      name: result.user.name,
      requestNumber: result.requestNumber,
      status: "CANCELLED",
      balanceDue: 0,
      reason: input.reason,
      paid: result.paid > 0,
      accountUrl: accountUrl(result.requestNumber),
    }),
  );
  return { paid: result.paid };
}

export async function addCustomNote(id: string, note: string, adminId: string): Promise<void> {
  const request = await getPrisma().customRequest.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!request) throw new AppError("NOT_FOUND", NOT_FOUND);
  await getPrisma().customRequestHistory.create({
    data: {
      requestId: id,
      fromStatus: request.status,
      toStatus: request.status,
      note: `${INTERNAL}${note}`,
      changedBy: adminId,
    },
  });
}
