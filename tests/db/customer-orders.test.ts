import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { changeOrderStatus } from "@/services/admin-orders";
import {
  cancelCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
  ownedOrderId,
} from "@/services/customer-orders";
import { orderCertificate, orderInvoice } from "@/services/documents";
import { hasDatabase } from "../helpers/db";

// The customer's order pages (Phase 8) on real rows ("zz-test-" prefix, removed afterwards):
// another customer's order is a 404, cancel before packing returns the stock once, internal notes
// never reach the customer, and the certificate exists only after delivery.

let session: { user: { id: string; role: string; email: string; name: string } } | null = null;
vi.mock("next-auth", async () => {
  const actual = await vi.importActual<typeof import("next-auth")>("next-auth");
  return { ...actual, getServerSession: async () => session };
});
vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});
vi.spyOn(console, "warn").mockImplementation(() => undefined);

const PREFIX = "zz-test-myorders-";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);
const ids = { owner: "", stranger: "", admin: "", category: "" };

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : String(error);
  }
}

let counter = 0;
async function paidOrder(status: "PLACED" | "PACKED" = "PLACED") {
  counter += 1;
  const painting = await prisma.painting.create({
    data: {
      slug: `${PREFIX}p${counter}-${run}`,
      titleEn: `Test ${counter}`,
      categoryId: ids.category,
      price: 500_000,
      stock: 0,
      widthCm: 30,
      heightCm: 40,
      material: "Gold foil on canvas",
    },
  });
  return prisma.order.create({
    data: {
      orderNumber: `KA-2099-${run.replace(/\D/g, "").padEnd(3, "1").slice(0, 3)}${String(counter).padStart(3, "0")}`,
      userId: ids.owner,
      status,
      paymentStatus: "PAID",
      addressSnapshot: {
        fullName: "Asha",
        phone: "+919876500001",
        line1: "12 Boring Road",
        line2: null,
        city: "Patna",
        state: "Bihar",
        pincode: "800001",
        country: "IN",
      },
      shippingZone: "BIHAR",
      subtotal: 500_000,
      shippingCharge: 15_000,
      total: 515_000,
      placedAt: new Date(),
      items: {
        create: {
          paintingId: painting.id,
          titleSnapshot: "Test",
          slugSnapshot: painting.slug,
          sizeSnapshot: "30 × 40 cm",
          materialSnapshot: "Gold foil",
          unitPrice: 500_000,
        },
      },
      payments: { create: { kind: "FULL", status: "PAID", amount: 515_000, paidAt: new Date() } },
      history: {
        create: [
          { fromStatus: null, toStatus: "PENDING", changedBy: "customer" },
          {
            fromStatus: "PENDING",
            toStatus: "PLACED",
            note: "Payment received online",
            changedBy: "system",
          },
          {
            fromStatus: "PLACED",
            toStatus: "PLACED",
            note: "[internal] Customer is a friend of the owner",
            changedBy: "admin",
          },
        ],
      },
    },
    include: { items: true },
  });
}

describe.skipIf(!hasDatabase)("customer orders", () => {
  beforeAll(async () => {
    const user = (name: string, role: "CUSTOMER" | "ADMIN" = "CUSTOMER") =>
      prisma.user.create({ data: { email: `${PREFIX}${name}-${run}@example.com`, name, role } });
    ids.owner = (await user("owner")).id;
    ids.stranger = (await user("stranger")).id;
    ids.admin = (await user("admin", "ADMIN")).id;
    ids.category = (
      await prisma.category.create({ data: { nameEn: "Zz", slug: `${PREFIX}cat-${run}` } })
    ).id;
  });

  afterAll(async () => {
    const users = (
      await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    await prisma.order.deleteMany({ where: { userId: { in: users } } });
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  });

  it("another customer's order does not exist for them (page, API and documents)", async () => {
    const order = await paidOrder();
    expect(await getCustomerOrder(ids.stranger, order.orderNumber)).toBeNull();
    expect(await codeOf(ownedOrderId(ids.stranger, order.orderNumber))).toBe("NOT_FOUND");
    expect(await codeOf(cancelCustomerOrder(ids.stranger, order.orderNumber, null))).toBe(
      "NOT_FOUND",
    );
    expect((await listCustomerOrders(ids.stranger, { limit: 20 })).items).toHaveLength(0);

    session = { user: { id: ids.stranger, role: "CUSTOMER", email: "s@example.com", name: "S" } };
    const route = await import("@/app/api/orders/[orderNumber]/route");
    const invoice = await import("@/app/api/orders/[orderNumber]/invoice/route");
    const call = (handler: unknown) =>
      (
        handler as (r: Request, c: { params: Promise<Record<string, string>> }) => Promise<Response>
      )(new Request("http://localhost:3000/api/orders/x"), {
        params: Promise.resolve({ orderNumber: order.orderNumber }),
      });
    expect((await call(route.GET)).status).toBe(404);
    expect((await call(invoice.GET)).status).toBe(404);
    session = { user: { id: ids.owner, role: "CUSTOMER", email: "o@example.com", name: "O" } };
    expect((await call(route.GET)).status).toBe(200);
    const pdf = await call(invoice.GET);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    session = null;
    expect((await call(route.GET)).status).toBe(401);
  });

  it("the timeline shows status changes only, never internal notes", async () => {
    const order = await paidOrder();
    const detail = await getCustomerOrder(ids.owner, order.orderNumber);
    expect(detail?.timeline.map((entry) => entry.status)).toEqual(["PENDING", "PLACED"]);
    expect(JSON.stringify(detail)).not.toContain("friend of the owner");
    expect(detail).toMatchObject({ canCancel: true, canPay: false });
    expect(detail?.lines[0]?.certificateNumber).toBeNull();
  });

  it("cancel before packing returns the painting once and tells the admin to refund", async () => {
    const order = await paidOrder();
    const paintingId = order.items[0]!.paintingId;
    const [first, second] = await Promise.allSettled([
      cancelCustomerOrder(ids.owner, order.orderNumber, "Ordered by mistake"),
      cancelCustomerOrder(ids.owner, order.orderNumber, "Ordered by mistake"),
    ]);
    expect([first.status, second.status].sort()).toEqual(["fulfilled", "rejected"]);
    expect((await prisma.painting.findUniqueOrThrow({ where: { id: paintingId } })).stock).toBe(1);
    expect(
      await prisma.stockMovement.count({ where: { orderId: order.id, reason: "CANCEL_RESTORE" } }),
    ).toBe(1);
    const row = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { history: true },
    });
    expect(row).toMatchObject({ status: "CANCELLED", paymentStatus: "PAID" });
    expect(row.history.some((h) => h.note?.includes("Refund it in the Razorpay dashboard"))).toBe(
      true,
    );
    const detail = await getCustomerOrder(ids.owner, order.orderNumber);
    expect(detail?.canCancel).toBe(false);
    expect(detail?.timeline.at(-1)).toMatchObject({
      status: "CANCELLED",
      note: "Cancelled by the customer: Ordered by mistake",
    });
  });

  it("a packed order can no longer be cancelled by the customer", async () => {
    const order = await paidOrder("PACKED");
    expect(await codeOf(cancelCustomerOrder(ids.owner, order.orderNumber, null))).toBe("CONFLICT");
    expect((await getCustomerOrder(ids.owner, order.orderNumber))?.canCancel).toBe(false);
  });

  it("PLACED -> DELIVERED in admin shows on the order and unlocks the certificate", async () => {
    const order = await paidOrder();
    const itemId = order.items[0]!.id;
    expect(await codeOf(orderCertificate(order.id, itemId))).toBe("CONFLICT");
    await changeOrderStatus(
      order.id,
      {
        from: "PLACED",
        to: "SHIPPED",
        courierName: "India Post",
        trackingNumber: "EE1IN",
        note: null,
      },
      ids.admin,
    );
    let detail = await getCustomerOrder(ids.owner, order.orderNumber);
    expect(detail).toMatchObject({
      status: "SHIPPED",
      courierName: "India Post",
      trackingNumber: "EE1IN",
      canCancel: false,
    });
    await changeOrderStatus(
      order.id,
      { from: "SHIPPED", to: "DELIVERED", courierName: null, trackingNumber: null, note: null },
      ids.admin,
    );
    detail = await getCustomerOrder(ids.owner, order.orderNumber);
    expect(detail?.status).toBe("DELIVERED");
    expect(detail?.lines[0]?.certificateNumber).toMatch(/^KA-COA-/);
    const file = await orderCertificate(await ownedOrderId(ids.owner, order.orderNumber), itemId);
    expect(Buffer.from(file.bytes).subarray(0, 5).toString()).toBe("%PDF-");
    expect((await orderInvoice(order.id)).filename).toContain(order.orderNumber);
  });
});
