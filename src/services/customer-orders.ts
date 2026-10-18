import { runTransaction } from "@/lib/db-transaction";
import { sendEmail, templateContext } from "@/lib/email";
import { orderCancelledEmail } from "@/lib/email/order-templates";
import { build } from "@/lib/email/templates";
import { AppError } from "@/lib/errors";
import type { OrderStatus } from "@/lib/order-status";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import { cancelUnpaidOrder, UNPAID_ORDER_TTL_MINUTES } from "@/services/checkout";
import { readAllSettings } from "@/services/settings";
import { restoreStock } from "@/services/stock";

// The customer's side of orders (07-pages.md, Account; docs/tasks/phase-8.md). Every query is
// scoped to the signed-in user: another customer's order number simply does not exist (404).

const NOT_FOUND = "Order not found.";

export interface CustomerOrderRow {
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  paymentStatus: string;
  total: number;
  items: number;
  image: string | null;
  firstTitle: string;
}

function clean(title: string): string {
  return title.replace(/^\[Sample\]\s*/, "");
}

export async function listCustomerOrders(
  userId: string,
  query: { cursor?: string | undefined; limit: number },
): Promise<Page<CustomerOrderRow>> {
  const rows = await getPrisma().order.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      orderNumber: true,
      createdAt: true,
      status: true,
      paymentStatus: true,
      total: true,
      items: { select: { titleSnapshot: true, imageSnapshot: true }, orderBy: { id: "asc" } },
    },
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  return {
    items: page.items.map((row) => ({
      orderNumber: row.orderNumber,
      createdAt: row.createdAt.toISOString(),
      status: row.status,
      paymentStatus: row.paymentStatus,
      total: row.total,
      items: row.items.length,
      image: row.items[0]?.imageSnapshot ?? null,
      firstTitle: clean(row.items[0]?.titleSnapshot ?? ""),
    })),
    meta: page.meta,
  };
}

export interface CustomerOrderDetail {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  paymentStatus: string;
  subtotal: number;
  shippingCharge: number;
  /** Coupon discount and code (0 / null without a coupon). */
  discount: number;
  couponCode: string | null;
  total: number;
  zone: string;
  courierName: string | null;
  trackingNumber: string | null;
  cancelReason: string | null;
  address: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  lines: {
    id: string;
    paintingId: string;
    slug: string;
    title: string;
    image: string | null;
    size: string;
    material: string;
    unitPrice: number;
    quantity: number;
    certificateNumber: string | null;
  }[];
  /** Status changes only: internal notes and admin bookkeeping are never shown to customers. */
  timeline: { status: OrderStatus; note: string | null; at: string }[];
  /** When the 30 minute payment window closes (unpaid orders only). */
  payBy: string | null;
  canCancel: boolean;
  canPay: boolean;
}

/** Null when the order does not exist or belongs to someone else (the page shows a 404). */
export async function getCustomerOrder(
  userId: string,
  orderNumber: string,
  now = new Date(),
): Promise<CustomerOrderDetail | null> {
  const order = await getPrisma().order.findFirst({
    where: { orderNumber, userId },
    include: {
      items: { orderBy: { id: "asc" } },
      history: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  if (!order) return null;
  const payBy = new Date(order.createdAt.getTime() + UNPAID_ORDER_TTL_MINUTES * 60_000);
  const unpaidOpen = order.status === "PENDING" && order.paymentStatus !== "PAID" && payBy > now;
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt.toISOString(),
    status: order.status,
    paymentStatus: order.paymentStatus,
    subtotal: order.subtotal,
    shippingCharge: order.shippingCharge,
    discount: order.discount,
    couponCode: order.couponCode,
    total: order.total,
    zone: order.shippingZone,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    cancelReason: order.cancelReason,
    address: order.addressSnapshot as unknown as CustomerOrderDetail["address"],
    lines: order.items.map((item) => ({
      id: item.id,
      paintingId: item.paintingId,
      slug: item.slugSnapshot,
      title: clean(item.titleSnapshot),
      image: item.imageSnapshot,
      size: item.sizeSnapshot,
      material: item.materialSnapshot,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      certificateNumber: order.status === "DELIVERED" ? item.certificateNumber : null,
    })),
    timeline: order.history
      .filter(
        (entry) => entry.fromStatus !== entry.toStatus && !entry.note?.startsWith("[internal]"),
      )
      .map((entry) => ({
        status: entry.toStatus,
        // Only the customer's own words or the cancellation reason are shown, never admin notes.
        note: entry.toStatus === "CANCELLED" ? entry.note : null,
        at: entry.createdAt.toISOString(),
      })),
    payBy: unpaidOpen ? payBy.toISOString() : null,
    canCancel: order.status === "PLACED" || unpaidOpen,
    canPay: unpaidOpen,
  };
}

/**
 * Customer cancels before packing (07-pages.md): an unpaid order simply closes; a paid PLACED
 * order is cancelled with a conditional update (stock returned once) and the admins are told to
 * refund it in Razorpay. Anything packed or later can no longer be cancelled here.
 */
export async function cancelCustomerOrder(
  userId: string,
  orderNumber: string,
  reason: string | null,
): Promise<{ slugs: string[]; refund: boolean }> {
  const order = await getPrisma().order.findFirst({
    where: { orderNumber, userId },
    select: { id: true, status: true, paymentStatus: true },
  });
  if (!order) throw new AppError("NOT_FOUND", NOT_FOUND);

  if (order.status === "PENDING") {
    const result = await cancelUnpaidOrder(
      order.id,
      reason || "Cancelled by the customer before payment",
      "customer",
    );
    if (!result.cancelled)
      throw new AppError("CONFLICT", "This order changed a moment ago. Please reload the page.");
    return { slugs: result.slugs, refund: false };
  }
  if (order.status !== "PLACED") {
    throw new AppError(
      "CONFLICT",
      "This order is already packed, so it can no longer be cancelled. Please contact us on WhatsApp.",
    );
  }

  const note = reason ? `Cancelled by the customer: ${reason}` : "Cancelled by the customer";
  const result = await runTransaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: "PLACED" },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: note.slice(0, 255) },
    });
    if (updated.count === 0) {
      throw new AppError(
        "CONFLICT",
        "This order was just packed or changed. Please reload the page.",
      );
    }
    const row = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      select: {
        orderNumber: true,
        paymentStatus: true,
        total: true,
        user: { select: { name: true, email: true } },
      },
    });
    const slugs = await restoreStock(tx, { orderId: order.id, orderNumber: row.orderNumber });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: "PLACED",
        toStatus: "CANCELLED",
        note: note.slice(0, 500),
        changedBy: "customer",
      },
    });
    if (row.paymentStatus === "PAID") {
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: "CANCELLED",
          toStatus: "CANCELLED",
          note: "[internal] The customer cancelled a paid order. Refund it in the Razorpay dashboard, then press Mark refunded.",
          changedBy: "system",
        },
      });
    }
    return { ...row, slugs };
  });

  const ctx = templateContext();
  const paid = result.paymentStatus === "PAID";
  await sendEmail(
    orderCancelledEmail(ctx, {
      to: result.user.email,
      name: result.user.name,
      orderNumber: result.orderNumber,
      reason: note,
      paid,
      accountUrl: `${ctx.siteUrl}/account/orders/${result.orderNumber}`,
    }),
  );
  for (const to of (await readAllSettings())["notify.adminEmails"]) {
    await sendEmail(
      build(to, `Order ${result.orderNumber} cancelled by the customer`, {
        siteName: ctx.siteName,
        heading: "An order was cancelled by the customer",
        paragraphs: [
          `${result.user.name} cancelled order ${result.orderNumber}. The painting is back on sale.`,
          paid
            ? "The order was paid: refund it in the Razorpay dashboard, then press Mark refunded."
            : "",
          reason ? `Reason given: ${reason}` : "",
        ].filter(Boolean),
        action: { label: "Open the order", url: `${ctx.siteUrl}/admin/orders/${order.id}` },
      }),
    );
  }
  return { slugs: result.slugs, refund: paid };
}

/** The order's id for document downloads, only for its owner. */
export async function ownedOrderId(userId: string, orderNumber: string): Promise<string> {
  const order = await getPrisma().order.findFirst({
    where: { orderNumber, userId },
    select: { id: true },
  });
  if (!order) throw new AppError("NOT_FOUND", NOT_FOUND);
  return order.id;
}
