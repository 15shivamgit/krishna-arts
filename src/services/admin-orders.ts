import type { Prisma } from "@/generated/prisma/client";
import { runTransaction } from "@/lib/db-transaction";
import { sendEmail, templateContext } from "@/lib/email";
import { orderCancelledEmail, orderStatusEmail } from "@/lib/email/order-templates";
import { AppError } from "@/lib/errors";
import {
  canMoveOrder,
  isOrderCancellable,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/order-status";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import type { AdminOrderQuery } from "@/lib/validations/orders";
import { nextSequence } from "@/services/sequences";

// Admin side of orders (06-admin-module.md, module 2). Every status change is a conditional
// update on the status the admin saw, so two admins cannot both act on the same order: the second
// gets "Someone else changed this order". Emails go out after the transaction commits.

export const CHANGED_ELSEWHERE = "Someone else changed this order. Reload the page to see it.";
const NOT_FOUND = "This order does not exist.";
const INTERNAL = "[internal] ";

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  total: number;
  status: OrderStatus;
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  zone: "BIHAR" | "REST_OF_INDIA" | "INTERNATIONAL";
  items: number;
}

export interface OrderAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface AdminOrderDetail extends AdminOrderRow {
  userId: string;
  customerPhone: string | null;
  address: OrderAddress;
  subtotal: number;
  shippingCharge: number;
  courierName: string | null;
  trackingNumber: string | null;
  customerNote: string | null;
  cancelReason: string | null;
  placedAt: string | null;
  updatedAt: string;
  lines: {
    id: string;
    paintingId: string;
    title: string;
    slug: string;
    image: string | null;
    size: string;
    material: string;
    unitPrice: number;
    quantity: number;
    certificateNumber: string | null;
  }[];
  payments: {
    id: string;
    kind: string;
    status: string;
    amount: number;
    razorpayOrderId: string | null;
    razorpayPaymentId: string | null;
    paidAt: string | null;
    failureReason: string | null;
  }[];
  history: {
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    note: string | null;
    internal: boolean;
    by: string;
    createdAt: string;
  }[];
}

/** "2026-10-16" in IST -> the UTC instant that day starts. */
export function istDayStart(day: string): Date {
  return new Date(`${day}T00:00:00.000+05:30`);
}

export function adminOrderWhere(
  query: Omit<AdminOrderQuery, "cursor" | "limit">,
): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  // Unpaid (PENDING) orders only show under their own filter: they are not orders to work on
  // yet and are auto-cancelled after 30 minutes (06-admin-module.md, module 2).
  where.status = query.status ?? { not: "PENDING" };
  if (query.payment) where.paymentStatus = query.payment;
  if (query.zone) where.shippingZone = query.zone;
  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from ? { gte: istDayStart(query.from) } : {}),
      ...(query.to ? { lt: new Date(istDayStart(query.to).getTime() + 86_400_000) } : {}),
    };
  }
  if (query.search) {
    const term = query.search;
    where.OR = [
      { orderNumber: { contains: term.toUpperCase() } },
      { user: { name: { contains: term } } },
      { user: { email: { contains: term.toLowerCase() } } },
      { user: { phone: { contains: term.replace(/\s/g, "") } } },
    ];
  }
  return where;
}

const rowSelect = {
  id: true,
  orderNumber: true,
  createdAt: true,
  total: true,
  status: true,
  paymentStatus: true,
  shippingZone: true,
  user: { select: { name: true, email: true } },
  _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

function toRow(row: Prisma.OrderGetPayload<{ select: typeof rowSelect }>): AdminOrderRow {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    createdAt: row.createdAt.toISOString(),
    customerName: row.user.name,
    customerEmail: row.user.email,
    total: row.total,
    status: row.status,
    paymentStatus: row.paymentStatus,
    zone: row.shippingZone,
    items: row._count.items,
  };
}

export async function listAdminOrders(query: AdminOrderQuery): Promise<Page<AdminOrderRow>> {
  const rows = await getPrisma().order.findMany({
    where: adminOrderWhere(query),
    select: rowSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  return { items: page.items.map(toRow), meta: page.meta };
}

/** Names for "changed by" (user ids), keeping "system" / "customer" as words. */
async function actorNames(ids: (string | null)[]): Promise<Map<string, string>> {
  const userIds = [
    ...new Set(ids.filter((id): id is string => Boolean(id) && /^c[a-z0-9]{20,}$/.test(id!))),
  ];
  const users = userIds.length
    ? await getPrisma().user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      })
    : [];
  return new Map(users.map((user) => [user.id, user.name]));
}

export function actorLabel(changedBy: string | null, names: Map<string, string>): string {
  if (!changedBy || changedBy === "system") return "System";
  if (changedBy === "customer") return "Customer";
  if (changedBy === "admin") return "Admin";
  return names.get(changedBy) ?? "Admin";
}

export async function getAdminOrder(id: string): Promise<AdminOrderDetail> {
  const order = await getPrisma().order.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      items: { orderBy: { id: "asc" } },
      payments: { orderBy: { createdAt: "asc" } },
      history: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  if (!order) throw new AppError("NOT_FOUND", NOT_FOUND);
  const names = await actorNames(order.history.map((entry) => entry.changedBy));
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt.toISOString(),
    customerName: order.user.name,
    customerEmail: order.user.email,
    customerPhone: order.user.phone,
    userId: order.userId,
    total: order.total,
    status: order.status,
    paymentStatus: order.paymentStatus,
    zone: order.shippingZone,
    items: order.items.length,
    address: order.addressSnapshot as unknown as OrderAddress,
    subtotal: order.subtotal,
    shippingCharge: order.shippingCharge,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    customerNote: order.customerNote,
    cancelReason: order.cancelReason,
    placedAt: order.placedAt?.toISOString() ?? null,
    updatedAt: order.updatedAt.toISOString(),
    lines: order.items.map((item) => ({
      id: item.id,
      paintingId: item.paintingId,
      title: item.titleSnapshot,
      slug: item.slugSnapshot,
      image: item.imageSnapshot,
      size: item.sizeSnapshot,
      material: item.materialSnapshot,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      certificateNumber: item.certificateNumber,
    })),
    payments: order.payments.map((payment) => ({
      id: payment.id,
      kind: payment.kind,
      status: payment.status,
      amount: payment.amount,
      razorpayOrderId: payment.razorpayOrderId,
      razorpayPaymentId: payment.razorpayPaymentId,
      paidAt: payment.paidAt?.toISOString() ?? null,
      failureReason: payment.failureReason,
    })),
    history: order.history.map((entry) => ({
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

function accountUrl(): string {
  return `${templateContext().siteUrl}/account/orders`;
}

const STATUS_TIME: Partial<Record<OrderStatus, "packedAt" | "shippedAt" | "deliveredAt">> = {
  PACKED: "packedAt",
  SHIPPED: "shippedAt",
  DELIVERED: "deliveredAt",
};

export async function changeOrderStatus(
  id: string,
  input: {
    from: OrderStatus;
    to: OrderStatus;
    courierName: string | null;
    trackingNumber: string | null;
    note: string | null;
  },
  adminId: string,
): Promise<void> {
  if (!canMoveOrder(input.from, input.to)) {
    throw new AppError(
      "CONFLICT",
      input.from === "PENDING"
        ? "This order is not paid yet, so it cannot be packed or shipped."
        : `An order that is "${ORDER_STATUS_LABELS[input.from]}" cannot be moved to "${ORDER_STATUS_LABELS[input.to]}".`,
    );
  }
  if (input.to === "SHIPPED" && (!input.courierName || !input.trackingNumber)) {
    const message = "Enter the courier name and the tracking number.";
    throw new AppError("VALIDATION_ERROR", message, {
      fields: {
        ...(input.courierName ? {} : { courierName: "Enter the courier name." }),
        ...(input.trackingNumber ? {} : { trackingNumber: "Enter the tracking number." }),
      },
    });
  }

  const order = await runTransaction(async (tx) => {
    const now = new Date();
    const timeField = STATUS_TIME[input.to];
    const updated = await tx.order.updateMany({
      where: { id, status: input.from },
      data: {
        status: input.to,
        ...(timeField ? { [timeField]: now } : {}),
        ...(input.courierName ? { courierName: input.courierName } : {}),
        ...(input.trackingNumber ? { trackingNumber: input.trackingNumber } : {}),
      },
    });
    if (updated.count === 0) {
      const exists = await tx.order.count({ where: { id } });
      throw new AppError(exists ? "CONFLICT" : "NOT_FOUND", exists ? CHANGED_ELSEWHERE : NOT_FOUND);
    }
    await tx.orderStatusHistory.create({
      data: {
        orderId: id,
        fromStatus: input.from,
        toStatus: input.to,
        note: input.note,
        changedBy: adminId,
      },
    });
    // Delivered paintings get their certificate of authenticity number.
    if (input.to === "DELIVERED") {
      const items = await tx.orderItem.findMany({
        where: { orderId: id, certificateNumber: null },
        select: { id: true },
      });
      for (const item of items) {
        await tx.orderItem.update({
          where: { id: item.id },
          data: { certificateNumber: await nextSequence(tx, "certificate", now) },
        });
      }
    }
    return tx.order.findUniqueOrThrow({
      where: { id },
      select: {
        orderNumber: true,
        courierName: true,
        trackingNumber: true,
        user: { select: { name: true, email: true } },
      },
    });
  });

  if (input.to === "PACKED" || input.to === "SHIPPED" || input.to === "DELIVERED") {
    await sendEmail(
      orderStatusEmail(templateContext(), {
        to: order.user.email,
        name: order.user.name,
        orderNumber: order.orderNumber,
        status: input.to,
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        accountUrl: accountUrl(),
      }),
    );
  }
}

/** Fix a courier name or tracking number after shipping (no email, no status change). */
export async function updateOrderCourier(
  id: string,
  input: { courierName: string | null; trackingNumber: string | null },
  adminId: string,
): Promise<void> {
  await runTransaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, select: { status: true } });
    if (!order) throw new AppError("NOT_FOUND", NOT_FOUND);
    await tx.order.update({ where: { id }, data: input });
    await tx.orderStatusHistory.create({
      data: {
        orderId: id,
        fromStatus: order.status,
        toStatus: order.status,
        note: `${INTERNAL}Courier details changed: ${input.courierName ?? "-"} / ${input.trackingNumber ?? "-"}`,
        changedBy: adminId,
      },
    });
  });
}

/** Cancels a PLACED or PACKED order, returns the paintings to stock (once) and emails the customer. */
export async function cancelAdminOrder(
  id: string,
  input: { from: OrderStatus; reason: string },
  adminId: string,
): Promise<{ paid: boolean }> {
  if (!isOrderCancellable(input.from)) {
    throw new AppError(
      "CONFLICT",
      "Only orders that are not shipped yet (To pack, Packed) can be cancelled.",
    );
  }
  const result = await runTransaction(async (tx) => {
    const now = new Date();
    // The status check and the update are one statement, so the stock is returned exactly once
    // even if two admins press Cancel together.
    const updated = await tx.order.updateMany({
      where: { id, status: input.from },
      data: { status: "CANCELLED", cancelledAt: now, cancelReason: input.reason },
    });
    if (updated.count === 0) {
      const exists = await tx.order.count({ where: { id } });
      throw new AppError(exists ? "CONFLICT" : "NOT_FOUND", exists ? CHANGED_ELSEWHERE : NOT_FOUND);
    }
    const order = await tx.order.findUniqueOrThrow({
      where: { id },
      select: {
        orderNumber: true,
        paymentStatus: true,
        user: { select: { name: true, email: true } },
        items: { select: { paintingId: true, quantity: true } },
      },
    });
    for (const item of order.items) {
      await tx.painting.update({
        where: { id: item.paintingId },
        data: { stock: { increment: item.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          paintingId: item.paintingId,
          change: item.quantity,
          reason: "CANCEL_RESTORE",
          orderId: id,
          note: `Order ${order.orderNumber} cancelled`,
          adminId,
        },
      });
    }
    await tx.orderStatusHistory.create({
      data: {
        orderId: id,
        fromStatus: input.from,
        toStatus: "CANCELLED",
        note: input.reason,
        changedBy: adminId,
      },
    });
    return order;
  });

  const paid = result.paymentStatus === "PAID";
  await sendEmail(
    orderCancelledEmail(templateContext(), {
      to: result.user.email,
      name: result.user.name,
      orderNumber: result.orderNumber,
      reason: input.reason,
      paid,
      accountUrl: accountUrl(),
    }),
  );
  return { paid };
}

/** After the refund was made in the Razorpay dashboard. */
export async function markOrderRefunded(
  id: string,
  note: string | null,
  adminId: string,
): Promise<void> {
  await runTransaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id, status: "CANCELLED", paymentStatus: "PAID" },
      data: { paymentStatus: "REFUNDED" },
    });
    if (updated.count === 0) {
      const order = await tx.order.findUnique({
        where: { id },
        select: { status: true, paymentStatus: true },
      });
      if (!order) throw new AppError("NOT_FOUND", NOT_FOUND);
      if (order.paymentStatus === "REFUNDED")
        throw new AppError("CONFLICT", "This order is already marked as refunded.");
      throw new AppError("CONFLICT", "Only a cancelled, paid order can be marked as refunded.");
    }
    await tx.payment.updateMany({
      where: { orderId: id, status: "PAID" },
      data: { status: "REFUNDED" },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: id,
        fromStatus: "CANCELLED",
        toStatus: "CANCELLED",
        note: `${INTERNAL}Refunded in Razorpay${note ? `: ${note}` : ""}`,
        changedBy: adminId,
      },
    });
  });
}

export async function addOrderNote(id: string, note: string, adminId: string): Promise<void> {
  const order = await getPrisma().order.findUnique({ where: { id }, select: { status: true } });
  if (!order) throw new AppError("NOT_FOUND", NOT_FOUND);
  await getPrisma().orderStatusHistory.create({
    data: {
      orderId: id,
      fromStatus: order.status,
      toStatus: order.status,
      note: `${INTERNAL}${note}`,
      changedBy: adminId,
    },
  });
}
