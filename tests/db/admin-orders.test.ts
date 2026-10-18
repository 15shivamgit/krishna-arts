import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { toCsv } from "@/lib/export/csv";
import { toPdf } from "@/lib/export/pdf";
import { toXlsx } from "@/lib/export/xlsx";
import { getPrisma } from "@/lib/prisma";
import {
  cancelCustomRequest,
  changeCustomStatus,
  getAdminCustomRequest,
  sendQuote,
} from "@/services/admin-custom-requests";
import {
  cancelAdminOrder,
  changeOrderStatus,
  getAdminOrder,
  listAdminOrders,
  markOrderRefunded,
} from "@/services/admin-orders";
import { updateCustomer } from "@/services/customers";
import { resolveReportRange } from "@/lib/report-range";
import { computeDashboard, computeSalesReport, istDay } from "@/services/dashboard";
import { orderCertificate, orderInvoice, orderPackingSlip } from "@/services/documents";
import { buildExportTable } from "@/services/exports";
import { hasDatabase } from "../helpers/db";

// Orders, custom requests and customers on real rows ("zz-test-" prefix, removed afterwards).
// Covers 06-admin-module.md acceptance: two admins on one order, stock returned once on cancel,
// shipping needs tracking, the last-admin guard, PDFs and exports.

vi.spyOn(console, "warn").mockImplementation(() => undefined);

const PREFIX = "zz-test-orders-";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 8);

const ADDRESS = {
  fullName: "आशा देवी",
  phone: "+919876500001",
  line1: "12 Boring Road",
  line2: null,
  city: "Patna",
  state: "Bihar",
  pincode: "800001",
  country: "IN",
};

let adminId = "";
let otherAdminId = "";
let customerId = "";
let categoryId = "";

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : String(error);
  }
}

/** A paid (PLACED) order for one painting that is now sold (stock 0), as checkout leaves it. */
async function paidOrder(label: string): Promise<{ orderId: string; paintingId: string }> {
  const painting = await prisma.painting.create({
    data: {
      slug: `${PREFIX}${label}-${run}`,
      titleEn: `Test ${label}`,
      categoryId,
      price: 1_000_000,
      widthCm: 30,
      heightCm: 40,
      material: "Gold foil on canvas",
      stock: 0,
      images: { create: { url: "/placeholders/painting-navy.webp", sortOrder: 0 } },
    },
  });
  const order = await prisma.order.create({
    data: {
      orderNumber: `ZZ-${run}-${label}`.toUpperCase().slice(0, 30),
      userId: customerId,
      status: "PLACED",
      paymentStatus: "PAID",
      addressSnapshot: ADDRESS,
      shippingZone: "BIHAR",
      subtotal: 1_000_000,
      shippingCharge: 15_000,
      total: 1_015_000,
      placedAt: new Date(),
      items: {
        create: {
          paintingId: painting.id,
          titleSnapshot: painting.titleEn,
          slugSnapshot: painting.slug,
          imageSnapshot: "/placeholders/painting-navy.webp",
          sizeSnapshot: "30 × 40 cm (12 × 15.5 in)",
          materialSnapshot: painting.material,
          unitPrice: 1_000_000,
        },
      },
      payments: {
        create: {
          kind: "FULL",
          status: "PAID",
          amount: 1_015_000,
          razorpayPaymentId: `pay_ZZ${run}${label}`,
          paidAt: new Date(),
        },
      },
      history: { create: { fromStatus: null, toStatus: "PLACED", changedBy: "system" } },
    },
  });
  return { orderId: order.id, paintingId: painting.id };
}

describe.skipIf(!hasDatabase)("admin orders, custom requests and customers", () => {
  beforeAll(async () => {
    const make = (name: string, role: "ADMIN" | "CUSTOMER") =>
      prisma.user.create({ data: { email: `${PREFIX}${name}-${run}@example.com`, name, role } });
    adminId = (await make("Admin One", "ADMIN")).id;
    otherAdminId = (await make("Admin Two", "ADMIN")).id;
    customerId = (await make("Asha Test", "CUSTOMER")).id;
    categoryId = (
      await prisma.category.create({ data: { nameEn: "Test", slug: `${PREFIX}cat-${run}` } })
    ).id;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({
      where: { email: { startsWith: PREFIX } },
      select: { id: true },
    });
    const ids = users.map((user) => user.id);
    await prisma.order.deleteMany({ where: { userId: { in: ids } } });
    await prisma.customRequest.deleteMany({ where: { userId: { in: ids } } });
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  });

  it("moves forward; a second admin acting on the old status gets a conflict", async () => {
    const { orderId } = await paidOrder("flow");
    await changeOrderStatus(
      orderId,
      { from: "PLACED", to: "PACKED", courierName: null, trackingNumber: null, note: null },
      adminId,
    );
    // Admin two still sees PLACED on their phone and presses "Mark as packed".
    const stale = changeOrderStatus(
      orderId,
      { from: "PLACED", to: "PACKED", courierName: null, trackingNumber: null, note: null },
      otherAdminId,
    );
    await expect(stale).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/Someone else changed this order/),
    });
    expect(
      await codeOf(
        changeOrderStatus(
          orderId,
          { from: "PACKED", to: "PLACED", courierName: null, trackingNumber: null, note: null },
          adminId,
        ),
      ),
    ).toBe("CONFLICT");
  });

  it("shipping needs a courier and tracking number; delivery assigns certificate numbers", async () => {
    const { orderId } = await paidOrder("ship");
    const missing = changeOrderStatus(
      orderId,
      { from: "PLACED", to: "SHIPPED", courierName: "DTDC", trackingNumber: null, note: null },
      adminId,
    );
    await expect(missing).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      fields: { trackingNumber: expect.any(String) },
    });

    await changeOrderStatus(
      orderId,
      { from: "PLACED", to: "SHIPPED", courierName: "DTDC", trackingNumber: "D123", note: null },
      adminId,
    );
    expect(
      await codeOf(orderCertificate(orderId, (await getAdminOrder(orderId)).lines[0]!.id)),
    ).toBe("CONFLICT");
    await changeOrderStatus(
      orderId,
      { from: "SHIPPED", to: "DELIVERED", courierName: null, trackingNumber: null, note: null },
      adminId,
    );

    const order = await getAdminOrder(orderId);
    expect(order.status).toBe("DELIVERED");
    expect(order.courierName).toBe("DTDC");
    expect(order.lines[0]!.certificateNumber).toMatch(/^KA-COA-\d{4}-\d{6}$/);
    expect(order.history.map((entry) => entry.toStatus)).toEqual([
      "PLACED",
      "SHIPPED",
      "DELIVERED",
    ]);
    expect(order.history.at(-1)?.by).toBe("Admin One");

    // PDFs: invoice, packing slip and certificate (Hindi name in the address prints).
    for (const file of [
      await orderInvoice(orderId),
      await orderPackingSlip(orderId),
      await orderCertificate(orderId, order.lines[0]!.id),
    ]) {
      expect(Buffer.from(file.bytes).subarray(0, 5).toString()).toBe("%PDF-");
    }
  });

  it("two admins cancelling at once: one succeeds, stock comes back exactly once", async () => {
    const { orderId, paintingId } = await paidOrder("cancel");
    const results = await Promise.allSettled([
      cancelAdminOrder(orderId, { from: "PLACED", reason: "Customer asked" }, adminId),
      cancelAdminOrder(orderId, { from: "PLACED", reason: "Customer asked" }, otherAdminId),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find(
      (result) => result.status === "rejected",
    ) as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ code: "CONFLICT" });

    const painting = await prisma.painting.findUniqueOrThrow({ where: { id: paintingId } });
    expect(painting.stock).toBe(1);
    expect(await prisma.stockMovement.count({ where: { orderId, reason: "CANCEL_RESTORE" } })).toBe(
      1,
    );

    // Refund is marked once, only for a cancelled paid order.
    await markOrderRefunded(orderId, "rfnd_1", adminId);
    expect(await codeOf(markOrderRefunded(orderId, null, adminId))).toBe("CONFLICT");
    const order = await getAdminOrder(orderId);
    expect(order.paymentStatus).toBe("REFUNDED");
    expect(order.payments[0]!.status).toBe("REFUNDED");
    expect(order.history.at(-1)).toMatchObject({ internal: true });

    expect(
      await codeOf(cancelAdminOrder(orderId, { from: "CANCELLED", reason: "again" }, adminId)),
    ).toBe("CONFLICT");
  });

  it("lists, exports and the dashboard agree on the same orders", async () => {
    const search = `ZZ-${run}`.toUpperCase();
    const page = await listAdminOrders({ search, limit: 50 });
    const table = await buildExportTable("orders", { search });
    expect(table.rows.map((row) => row[0])).toEqual(page.items.map((order) => order.orderNumber));
    expect(page.items.length).toBeGreaterThanOrEqual(3);

    expect(new TextDecoder().decode(toCsv(table))).toContain(search);
    expect(Buffer.from(toXlsx(table)).subarray(0, 2).toString()).toBe("PK");
    expect(
      Buffer.from(await toPdf(table))
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");

    const dashboard = await computeDashboard();
    const toPack = await listAdminOrders({ status: "PLACED", limit: 50 });
    expect(dashboard.ordersToPack).toBeGreaterThanOrEqual(toPack.items.length);
    // Today's sales include the paid test orders that were not cancelled (2 × ₹10,150).
    expect(dashboard.sales.today).toBeGreaterThanOrEqual(2 * 1_015_000);
    // The filtered report (owner request 2026-10-18) counts the same paid orders today.
    const report = await computeSalesReport(resolveReportRange({ period: "today" }));
    expect(report.total).toBeGreaterThanOrEqual(2 * 1_015_000);
    expect(report.chart).toHaveLength(1);
    expect(report.chart[0]?.key).toBe(istDay(new Date()));
  });

  it("custom request: quote, edit quote, work steps, ship only when fully paid, cancel", async () => {
    const request = await prisma.customRequest.create({
      data: {
        requestNumber: `ZZC-${run}`.toUpperCase(),
        userId: customerId,
        description: "Radha Krishna on a swing, 24 x 36 inches",
        status: "REQUESTED",
        history: { create: { toStatus: "REQUESTED", changedBy: "system" } },
      },
    });
    await sendQuote(
      request.id,
      { quotedPrice: 2_500_000, advancePercent: 50, estimatedDays: 21, message: "Thank you" },
      adminId,
    );
    await sendQuote(
      request.id,
      { quotedPrice: 2_400_000, advancePercent: 40, estimatedDays: 20, message: null },
      adminId,
    );
    let detail = await getAdminCustomRequest(request.id);
    expect(detail).toMatchObject({ status: "QUOTED", quotedPrice: 2_400_000, advancePercent: 40 });

    // The customer pays the advance (Phase 9 does this through Razorpay).
    await prisma.customRequest.update({ where: { id: request.id }, data: { status: "ACCEPTED" } });
    await prisma.payment.create({
      data: {
        customRequestId: request.id,
        kind: "ADVANCE",
        status: "PAID",
        amount: 960_000,
        paidAt: new Date(),
      },
    });
    expect(
      await codeOf(
        sendQuote(
          request.id,
          { quotedPrice: 1, advancePercent: 1, estimatedDays: 1, message: null },
          adminId,
        ),
      ),
    ).toBe("CONFLICT");

    await changeCustomStatus(
      request.id,
      { from: "ACCEPTED", to: "READY", courierName: null, trackingNumber: null, note: null },
      adminId,
    );
    const ship = changeCustomStatus(
      request.id,
      { from: "READY", to: "SHIPPED", courierName: "DTDC", trackingNumber: "C1", note: null },
      adminId,
    );
    await expect(ship).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/not paid the full price/),
    });
    detail = await getAdminCustomRequest(request.id);
    expect(detail).toMatchObject({ paid: 960_000, balanceDue: 1_440_000, fullyPaid: false });

    const cancelled = await cancelCustomRequest(
      request.id,
      { from: "READY", reason: "Customer moved abroad" },
      adminId,
    );
    expect(cancelled.paid).toBe(960_000);
    detail = await getAdminCustomRequest(request.id);
    expect(detail.status).toBe("CANCELLED");
    expect(detail.history.at(-1)).toMatchObject({
      internal: true,
      note: expect.stringMatching(/refund/),
    });
  });

  it("customers: demote another admin, but never yourself", async () => {
    expect(await codeOf(updateCustomer(adminId, { role: "CUSTOMER" }, adminId))).toBe("CONFLICT");
    expect(await codeOf(updateCustomer(adminId, { isActive: false }, adminId))).toBe("CONFLICT");
    const demoted = await updateCustomer(otherAdminId, { role: "CUSTOMER" }, adminId);
    expect(demoted.role).toBe("CUSTOMER");
    const user = await prisma.user.findUniqueOrThrow({ where: { id: otherAdminId } });
    expect(user.passwordChangedAt).not.toBeNull();
    const off = await updateCustomer(customerId, { isActive: false }, adminId);
    expect(off.isActive).toBe(false);
  });
});
