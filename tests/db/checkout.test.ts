import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { resetEnvCache } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { addToCart, getCartView, mergeGuestCart } from "@/services/cart";
import { cancelUnpaidOrder, getQuote, placeOrder, retryPayment } from "@/services/checkout";
import { cancelExpiredUnpaidOrders } from "@/services/maintenance";
import { setPaymentGateway } from "@/services/payment-gateway";
import {
  confirmOnlinePayment,
  processRazorpayWebhook,
  verifyBrowserPayment,
} from "@/services/payments";
import { hasDatabase } from "../helpers/db";

// Cart, checkout and payments on real rows ("zz-test-" prefix, removed afterwards) with a fake
// payment gateway. Covers the Phase 7 safety rules: amount tampering, a double webhook, two
// buyers for one painting, and a payment that arrives after the 30 minute auto-cancel.

vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});
vi.spyOn(console, "warn").mockImplementation(() => undefined);
vi.spyOn(console, "error").mockImplementation(() => undefined);

const PREFIX = "zz-test-checkout-";
const KEY_SECRET = "test_key_secret_for_checkout";
const WEBHOOK_SECRET = "test_webhook_secret_for_checkout";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);

let gatewayCalls = 0;
let gatewayFails = false;

const ids = { buyer: "", other: "", category: "", bihar: "", otherAddress: "", abroad: "" };
const paintings: Record<string, string> = {};

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : String(error);
  }
}

function sign(orderId: string, paymentId: string) {
  return createHmac("sha256", KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
}

function webhook(body: object, eventId: string) {
  const rawBody = JSON.stringify(body);
  return {
    rawBody,
    eventId,
    signature: createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex"),
  };
}

async function painting(name: string, price = 1_000_000, stock = 1) {
  const row = await prisma.painting.create({
    data: {
      slug: `${PREFIX}${name}-${run}`,
      titleEn: `Test ${name}`,
      categoryId: ids.category,
      price,
      stock,
      widthCm: 30,
      heightCm: 40,
      material: "Gold foil on canvas",
      images: { create: { url: "/placeholders/painting-navy.webp", sortOrder: 0 } },
    },
  });
  paintings[name] = row.id;
  return row.id;
}

const key = () => `${run}${Math.random().toString(36).slice(2)}xxxxxxxxxxxxxxxx`.slice(0, 32);

describe.skipIf(!hasDatabase)("cart, checkout and payments", () => {
  beforeAll(async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_dummy";
    process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    resetEnvCache();
    setPaymentGateway({
      isConfigured: () => true,
      createOrder: async () => {
        if (gatewayFails) throw new AppError("SERVICE_UNAVAILABLE", "Gateway down");
        gatewayCalls += 1;
        return { id: `order_ZZ${run}${gatewayCalls}`, keyId: "rzp_test_dummy" };
      },
    });

    const user = (name: string) =>
      prisma.user.create({
        data: { email: `${PREFIX}${name}-${run}@example.com`, name, phone: "+919876500009" },
      });
    ids.buyer = (await user("buyer")).id;
    ids.other = (await user("other")).id;
    ids.category = (
      await prisma.category.create({ data: { nameEn: "Zz", slug: `${PREFIX}cat-${run}` } })
    ).id;
    const address = (userId: string, state: string, country = "IN") =>
      prisma.address.create({
        data: {
          userId,
          fullName: "Asha",
          phone: "+919876500009",
          line1: "12 Boring Road",
          city: "Patna",
          state,
          pincode: country === "IN" ? "800001" : "SW1A 1AA",
          country,
          isDefault: true,
        },
      });
    ids.bihar = (await address(ids.buyer, "Bihar")).id;
    ids.otherAddress = (await address(ids.other, "Delhi")).id;
    ids.abroad = (await address(ids.buyer, "London", "GB")).id;
  });

  afterAll(async () => {
    setPaymentGateway(null);
    for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"])
      process.env[k] = "";
    resetEnvCache();
    const users = (
      await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    await prisma.order.deleteMany({ where: { userId: { in: users } } });
    await prisma.webhookEvent.deleteMany({ where: { eventId: { startsWith: `evt_zz_${run}` } } });
    await prisma.cart.deleteMany({
      where: { OR: [{ userId: { in: users } }, { guestToken: { startsWith: `zzguest${run}` } }] },
    });
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  });

  beforeEach(() => {
    gatewayFails = false;
  });

  it("cart: quantity never above stock; a guest cart merges into the account at login", async () => {
    const id = await painting("cart", 500_000, 1);
    const guest = { guestToken: `zzguest${run}` };
    await addToCart(guest, { paintingId: id, quantity: 1 });
    expect((await addToCart(guest, { paintingId: id, quantity: 3 })).quantity).toBe(1);
    expect(await mergeGuestCart(guest.guestToken, ids.buyer)).toEqual({ merged: true, moved: 1 });
    const view = await getCartView({ userId: ids.buyer });
    expect(view).toMatchObject({ count: 1, subtotal: 500_000, hasUnavailable: false });
    expect(await prisma.cart.count({ where: { guestToken: guest.guestToken } })).toBe(0);
  });

  it("quote: Bihar shipping from settings; international refused when switched off", async () => {
    const quote = await getQuote(ids.buyer, ids.bihar);
    const settings = await prisma.setting.findUnique({ where: { key: "shipping.bihar" } });
    expect(quote.zone).toBe("BIHAR");
    expect(quote.shipping).toBe((settings?.value as number | undefined) ?? 15_000);
    expect(quote.total).toBe(quote.subtotal + quote.shipping);
    const intl = await prisma.setting.findUnique({
      where: { key: "shipping.internationalEnabled" },
    });
    if (intl?.value === false) {
      expect(await codeOf(getQuote(ids.buyer, ids.abroad))).toBe("CONFLICT");
    }
  });

  it("refuses a tampered total and creates nothing", async () => {
    const quote = await getQuote(ids.buyer, ids.bihar);
    const before = await prisma.order.count({ where: { userId: ids.buyer } });
    const error = await placeOrder(ids.buyer, {
      addressId: ids.bihar,
      expectedTotal: quote.total - 100,
      idempotencyKey: key(),
    }).catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: "CONFLICT",
      fields: { expectedTotal: String(quote.total) },
    });
    expect(await prisma.order.count({ where: { userId: ids.buyer } })).toBe(before);
    expect((await prisma.painting.findUniqueOrThrow({ where: { id: paintings.cart } })).stock).toBe(
      1,
    );
  });

  it("places, verifies once, clears the cart; a repeated key returns the same order", async () => {
    const quote = await getQuote(ids.buyer, ids.bihar);
    const idempotencyKey = key();
    const started = await placeOrder(ids.buyer, {
      addressId: ids.bihar,
      expectedTotal: quote.total,
      idempotencyKey,
    });
    expect(started.amount).toBe(quote.total);
    expect((await prisma.painting.findUniqueOrThrow({ where: { id: paintings.cart } })).stock).toBe(
      0,
    );
    const again = await placeOrder(ids.buyer, {
      addressId: ids.bihar,
      expectedTotal: quote.total,
      idempotencyKey,
    });
    expect(again.orderNumber).toBe(started.orderNumber);

    expect(
      await codeOf(
        verifyBrowserPayment(
          {
            razorpayOrderId: again.razorpayOrderId,
            razorpayPaymentId: "pay_x",
            signature: "forged",
          },
          ids.buyer,
        ),
      ),
    ).toBe("PAYMENT_FAILED");
    // Someone else's account cannot confirm this order with a real signature.
    expect(
      await codeOf(
        verifyBrowserPayment(
          {
            razorpayOrderId: again.razorpayOrderId,
            razorpayPaymentId: `pay_ZZ${run}a`,
            signature: sign(again.razorpayOrderId, `pay_ZZ${run}a`),
          },
          ids.other,
        ),
      ),
    ).toBe("NOT_FOUND");

    const paid = await verifyBrowserPayment(
      {
        razorpayOrderId: again.razorpayOrderId,
        razorpayPaymentId: `pay_ZZ${run}a`,
        signature: sign(again.razorpayOrderId, `pay_ZZ${run}a`),
      },
      ids.buyer,
    );
    expect(paid.kind).toBe("confirmed");
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: started.orderNumber },
      include: { payments: true },
    });
    expect(order).toMatchObject({ status: "PLACED", paymentStatus: "PAID" });
    expect(order.placedAt).not.toBeNull();
    expect(order.payments.filter((p) => p.status === "PAID")).toHaveLength(1);
    expect((await getCartView({ userId: ids.buyer })).lines).toHaveLength(0);
    const replay = await verifyBrowserPayment(
      {
        razorpayOrderId: again.razorpayOrderId,
        razorpayPaymentId: `pay_ZZ${run}a`,
        signature: sign(again.razorpayOrderId, `pay_ZZ${run}a`),
      },
      ids.buyer,
    );
    expect(replay.kind).toBe("already-paid");
  });

  it("two buyers for one painting: exactly one order gets it", async () => {
    const id = await painting("race", 700_000, 1);
    await addToCart({ userId: ids.buyer }, { paintingId: id, quantity: 1 });
    await addToCart({ userId: ids.other }, { paintingId: id, quantity: 1 });
    const [a, b] = await Promise.all([
      getQuote(ids.buyer, ids.bihar),
      getQuote(ids.other, ids.otherAddress),
    ]);
    const results = await Promise.allSettled([
      placeOrder(ids.buyer, {
        addressId: ids.bihar,
        expectedTotal: a.total,
        idempotencyKey: key(),
      }),
      placeOrder(ids.other, {
        addressId: ids.otherAddress,
        expectedTotal: b.total,
        idempotencyKey: key(),
      }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      (results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason,
    ).toMatchObject({ code: "OUT_OF_STOCK" });
    expect((await prisma.painting.findUniqueOrThrow({ where: { id } })).stock).toBe(0);
    expect(await prisma.stockMovement.count({ where: { paintingId: id, reason: "SALE" } })).toBe(1);
    // Clean up for the next tests: the winner's unpaid order goes back.
    const winner = (
      results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<{
        orderNumber: string;
      }>
    ).value;
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: winner.orderNumber },
    });
    await cancelUnpaidOrder(order.id, "test", "system");
    expect((await prisma.painting.findUniqueOrThrow({ where: { id } })).stock).toBe(1);
    await prisma.cartItem.deleteMany({ where: { paintingId: id } });
  });

  it("a failed gateway call cancels the new order and frees the painting", async () => {
    const id = await painting("gateway", 400_000, 1);
    await addToCart({ userId: ids.buyer }, { paintingId: id, quantity: 1 });
    const quote = await getQuote(ids.buyer, ids.bihar);
    gatewayFails = true;
    expect(
      await codeOf(
        placeOrder(ids.buyer, {
          addressId: ids.bihar,
          expectedTotal: quote.total,
          idempotencyKey: key(),
        }),
      ),
    ).toBe("SERVICE_UNAVAILABLE");
    expect((await prisma.painting.findUniqueOrThrow({ where: { id } })).stock).toBe(1);
    const order = await prisma.order.findFirstOrThrow({
      where: { userId: ids.buyer, items: { some: { paintingId: id } } },
    });
    expect(order.status).toBe("CANCELLED");
  });

  it("webhook: wrong amount is not paid, right amount is, a redelivery is a duplicate", async () => {
    const quote = await getQuote(ids.buyer, ids.bihar);
    const started = await placeOrder(ids.buyer, {
      addressId: ids.bihar,
      expectedTotal: quote.total,
      idempotencyKey: key(),
    });
    const entity = (amount: number) => ({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: `pay_ZZ${run}w`,
            order_id: started.razorpayOrderId,
            amount,
            currency: "INR",
          },
        },
      },
    });

    const tampered = await processRazorpayWebhook(webhook(entity(100), `evt_zz_${run}_1`));
    expect(tampered.status).toBe("ignored");
    expect(
      (await prisma.order.findUniqueOrThrow({ where: { orderNumber: started.orderNumber } }))
        .status,
    ).toBe("PENDING");

    expect(
      await codeOf(
        processRazorpayWebhook({
          ...webhook(entity(started.amount), `evt_zz_${run}_2`),
          signature: "bad",
        }),
      ),
    ).toBe("PAYMENT_FAILED");

    const good = webhook(entity(started.amount), `evt_zz_${run}_3`);
    expect((await processRazorpayWebhook(good)).status).toBe("processed");
    expect((await processRazorpayWebhook(good)).status).toBe("duplicate");
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: started.orderNumber },
      include: { history: true },
    });
    expect(order.status).toBe("PLACED");
    expect(order.history.filter((h) => h.toStatus === "PLACED")).toHaveLength(1);
  });

  it("payment after the 30 minute auto-cancel: money recorded, order stays cancelled for a refund", async () => {
    const id = await painting("late", 300_000, 1);
    await addToCart({ userId: ids.buyer }, { paintingId: id, quantity: 1 });
    const quote = await getQuote(ids.buyer, ids.bihar);
    const started = await placeOrder(ids.buyer, {
      addressId: ids.bihar,
      expectedTotal: quote.total,
      idempotencyKey: key(),
    });
    const late = await prisma.order.update({
      where: { orderNumber: started.orderNumber },
      data: { createdAt: new Date(Date.now() - 31 * 60_000) },
    });
    expect(await codeOf(retryPayment(ids.buyer, started.orderNumber))).toBe("CONFLICT");

    // Limited to this test's order: the dev database may hold other unpaid orders.
    const job = await cancelExpiredUnpaidOrders({ orderIds: [late.id] });
    expect(job).toEqual({ found: 1, cancelled: 1 });
    expect((await prisma.painting.findUniqueOrThrow({ where: { id } })).stock).toBe(1);

    const outcome = await confirmOnlinePayment({
      razorpayOrderId: started.razorpayOrderId,
      razorpayPaymentId: `pay_ZZ${run}late`,
      amount: started.amount,
    });
    expect(outcome.kind).toBe("paid-after-cancel");
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: started.orderNumber },
      include: { history: true, payments: true },
    });
    expect(order).toMatchObject({ status: "CANCELLED", paymentStatus: "PAID" });
    expect(order.payments.some((p) => p.status === "PAID")).toBe(true);
    expect(order.history.at(-1)?.note).toMatch(/Refund the customer/);
    // The painting was put back on sale and was not taken again.
    expect((await prisma.painting.findUniqueOrThrow({ where: { id } })).stock).toBe(1);
  });
});
