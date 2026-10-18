import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { resetEnvCache } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { readAllSettings } from "@/services/settings";
import { addToCart, getCartView } from "@/services/cart";
import { cancelUnpaidOrder, getQuote, placeOrder } from "@/services/checkout";
import { setPaymentGateway } from "@/services/payment-gateway";
import { hasDatabase } from "../helpers/db";

// Painting offers and coupons on real rows ("zz-test-" prefix, removed afterwards) with a fake
// payment gateway (owner request 2026-10-18): the offer price everywhere, no coupon on offer
// paintings, first-order and usage limits, a coupon that stops working before payment, the
// ₹1 minimum, and the database rule total = subtotal + shipping - discount.

vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});
vi.spyOn(console, "warn").mockImplementation(() => undefined);
vi.spyOn(console, "error").mockImplementation(() => undefined);

const PREFIX = "zz-test-offers-";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);
const CODE = (name: string) => `ZZ${run}${name}`.toUpperCase();
let gatewayCalls = 0;

const ids = { category: "", buyerA: "", buyerB: "", addressA: "", addressB: "" };

async function painting(name: string, price: number, offer?: { price: number; endsAt?: Date }) {
  const row = await prisma.painting.create({
    data: {
      slug: `${PREFIX}${name}-${run}`,
      titleEn: `Test ${name}`,
      categoryId: ids.category,
      price,
      offerPrice: offer?.price ?? null,
      offerEndsAt: offer?.endsAt ?? null,
      stock: 1,
      widthCm: 30,
      heightCm: 40,
      material: "Gold foil on canvas",
      images: { create: { url: "/placeholders/painting-navy.webp", sortOrder: 0 } },
    },
  });
  return row.id;
}

function coupon(name: string, data: Record<string, unknown> = {}) {
  return prisma.coupon.create({
    data: { code: CODE(name), kind: "PERCENT", value: 10, ...data },
  });
}

const key = () => `${run}${Math.random().toString(36).slice(2)}xxxxxxxxxxxxxxxx`.slice(0, 32);

async function problemOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    if (error instanceof AppError) return error.fields?.couponCode ?? error.code;
    throw error;
  }
}

async function emptyCart(userId: string) {
  await prisma.cartItem.deleteMany({ where: { cart: { userId } } });
}

describe.skipIf(!hasDatabase)("painting offers and coupons", () => {
  beforeAll(async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_dummy";
    process.env.RAZORPAY_KEY_SECRET = "test_key_secret_for_offers";
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret_for_offers";
    resetEnvCache();
    setPaymentGateway({
      isConfigured: () => true,
      createOrder: async () => {
        gatewayCalls += 1;
        return { id: `order_ZZOF${run}${gatewayCalls}`, keyId: "rzp_test_dummy" };
      },
    });
    ids.category = (
      await prisma.category.create({ data: { nameEn: "Zz", slug: `${PREFIX}cat-${run}` } })
    ).id;
    for (const name of ["A", "B"] as const) {
      const user = await prisma.user.create({
        data: { email: `${PREFIX}${name}-${run}@example.com`, name, phone: "+919876500009" },
      });
      const address = await prisma.address.create({
        data: {
          userId: user.id,
          fullName: name,
          phone: "+919876500009",
          line1: "12 Boring Road",
          city: "Patna",
          state: "Bihar",
          pincode: "800001",
          country: "IN",
          isDefault: true,
        },
      });
      ids[`buyer${name}`] = user.id;
      ids[`address${name}`] = address.id;
    }
  });

  afterAll(async () => {
    setPaymentGateway(null);
    for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"])
      process.env[k] = "";
    resetEnvCache();
    const users = [ids.buyerA, ids.buyerB].filter(Boolean);
    await prisma.order.deleteMany({ where: { userId: { in: users } } });
    await prisma.cart.deleteMany({ where: { userId: { in: users } } });
    await prisma.coupon.deleteMany({ where: { code: { startsWith: CODE("") } } });
    await prisma.painting.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  });

  it("an offer price is what the cart, the quote and the order charge", async () => {
    const id = await painting("offer", 700_000, { price: 599_900 });
    await addToCart({ userId: ids.buyerA }, { paintingId: id, quantity: 1 });
    const cart = await getCartView({ userId: ids.buyerA });
    expect(cart.lines[0]).toMatchObject({ price: 599_900, listPrice: 700_000 });
    expect(cart.subtotal).toBe(599_900);

    const quote = await getQuote(ids.buyerA, ids.addressA);
    expect(quote.lines[0]).toMatchObject({ unitPrice: 599_900, listPrice: 700_000 });
    expect(quote.total).toBe(599_900 + quote.shipping);

    const started = await placeOrder(ids.buyerA, {
      addressId: ids.addressA,
      expectedTotal: quote.total,
      idempotencyKey: key(),
    });
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: started.orderNumber },
      include: { items: true, payments: true },
    });
    expect(order.items[0]).toMatchObject({ unitPrice: 599_900, listPrice: 700_000 });
    expect(order).toMatchObject({ subtotal: 599_900, discount: 0, couponCode: null });
    expect(order.payments[0]?.amount).toBe(order.total);
    await cancelUnpaidOrder(order.id, "test cleanup", "system");
  });

  it("an expired offer is ignored", async () => {
    const id = await painting("ended", 700_000, {
      price: 599_900,
      endsAt: new Date(Date.now() - 60_000),
    });
    await emptyCart(ids.buyerB);
    await addToCart({ userId: ids.buyerB }, { paintingId: id, quantity: 1 });
    const quote = await getQuote(ids.buyerB, ids.addressB);
    expect(quote.lines[0]).toMatchObject({ unitPrice: 700_000, listPrice: null });
    await emptyCart(ids.buyerB);
  });

  it("a coupon discounts only the paintings not on offer, and is stored on the order", async () => {
    await coupon("TEN");
    const onOffer = await painting("mix-offer", 700_000, { price: 600_000 });
    const regular = await painting("mix-regular", 1_650_000);
    await emptyCart(ids.buyerB);
    await addToCart({ userId: ids.buyerB }, { paintingId: onOffer, quantity: 1 });
    await addToCart({ userId: ids.buyerB }, { paintingId: regular, quantity: 1 });

    const quote = await getQuote(ids.buyerB, ids.addressB, ` ${CODE("ten").toLowerCase()} `);
    expect(quote.couponProblem).toBeNull();
    expect(quote.coupon?.code).toBe(CODE("TEN"));
    // 10% of ₹16,500 only; the ₹6,000 offer painting gets nothing more.
    expect(quote.discount).toBe(165_000);
    expect(quote.total).toBe(600_000 + 1_650_000 + quote.shipping - 165_000);

    const started = await placeOrder(ids.buyerB, {
      addressId: ids.addressB,
      expectedTotal: quote.total,
      idempotencyKey: key(),
      couponCode: CODE("TEN"),
    });
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: started.orderNumber },
      include: { payments: true },
    });
    expect(order).toMatchObject({ discount: 165_000, couponCode: CODE("TEN") });
    expect(order.couponId).not.toBeNull();
    expect(order.payments[0]?.amount).toBe(quote.total);
    expect(started.amount).toBe(quote.total);
    await cancelUnpaidOrder(order.id, "test cleanup", "system");
  });

  it("a cart with only offer paintings gets no coupon", async () => {
    await coupon("OFFERONLY");
    const id = await painting("only-offer", 700_000, { price: 600_000 });
    await emptyCart(ids.buyerA);
    await addToCart({ userId: ids.buyerA }, { paintingId: id, quantity: 1 });
    const quote = await getQuote(ids.buyerA, ids.addressA, CODE("OFFERONLY"));
    expect(quote).toMatchObject({ discount: 0, coupon: null, couponProblem: "onlyOfferItems" });
    await emptyCart(ids.buyerA);
  });

  it("first-order coupons: an unpaid attempt does not count, a placed order does", async () => {
    await coupon("WELCOME", { firstOrderOnly: true, perCustomerLimit: null });
    const id = await painting("welcome", 1_000_000);
    await emptyCart(ids.buyerA);
    await addToCart({ userId: ids.buyerA }, { paintingId: id, quantity: 1 });
    // Buyer A only has cancelled orders so far.
    expect((await getQuote(ids.buyerA, ids.addressA, CODE("WELCOME"))).couponProblem).toBeNull();

    const placed = await prisma.order.create({
      data: {
        orderNumber: `ZZ-${run}-PLACED`,
        userId: ids.buyerA,
        status: "PLACED",
        paymentStatus: "PAID",
        addressSnapshot: {},
        shippingZone: "BIHAR",
        subtotal: 100_000,
        shippingCharge: 0,
        total: 100_000,
      },
    });
    expect((await getQuote(ids.buyerA, ids.addressA, CODE("WELCOME"))).couponProblem).toBe(
      "firstOrderOnly",
    );
    await prisma.order.delete({ where: { id: placed.id } });
    await emptyCart(ids.buyerA);
  });

  it("a usage limit is shared by all buyers, and a cancelled order gives the use back", async () => {
    await coupon("ONCE", { usageLimit: 1 });
    const first = await painting("once-a", 1_000_000);
    const second = await painting("once-b", 1_000_000);
    await emptyCart(ids.buyerA);
    await emptyCart(ids.buyerB);
    await addToCart({ userId: ids.buyerA }, { paintingId: first, quantity: 1 });
    await addToCart({ userId: ids.buyerB }, { paintingId: second, quantity: 1 });

    const quoteA = await getQuote(ids.buyerA, ids.addressA, CODE("ONCE"));
    const started = await placeOrder(ids.buyerA, {
      addressId: ids.addressA,
      expectedTotal: quoteA.total,
      idempotencyKey: key(),
      couponCode: CODE("ONCE"),
    });
    expect((await getQuote(ids.buyerB, ids.addressB, CODE("ONCE"))).couponProblem).toBe("usedUp");

    const orderA = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: started.orderNumber },
    });
    await cancelUnpaidOrder(orderA.id, "test", "system");
    expect((await getQuote(ids.buyerB, ids.addressB, CODE("ONCE"))).couponProblem).toBeNull();
    await emptyCart(ids.buyerB);
  });

  it("a coupon switched off after the quote stops the order and charges nothing", async () => {
    const row = await coupon("OFF");
    const id = await painting("switched-off", 1_000_000);
    await emptyCart(ids.buyerB);
    await addToCart({ userId: ids.buyerB }, { paintingId: id, quantity: 1 });
    const quote = await getQuote(ids.buyerB, ids.addressB, CODE("OFF"));
    expect(quote.discount).toBe(100_000);
    await prisma.coupon.update({ where: { id: row.id }, data: { isActive: false } });

    const before = await prisma.order.count({ where: { userId: ids.buyerB } });
    expect(
      await problemOf(
        placeOrder(ids.buyerB, {
          addressId: ids.addressB,
          expectedTotal: quote.total,
          idempotencyKey: key(),
          couponCode: CODE("OFF"),
        }),
      ),
    ).toBe("inactive");
    expect(await prisma.order.count({ where: { userId: ids.buyerB } })).toBe(before);
    expect((await prisma.painting.findUniqueOrThrow({ where: { id } })).stock).toBe(1);
    await emptyCart(ids.buyerB);
  });

  it("a flat coupon never takes the total below shipping, nor below ₹1", async () => {
    await coupon("BIG", { kind: "FLAT", value: 10_000_000, perCustomerLimit: null });
    const id = await painting("big", 1_000_000);
    await emptyCart(ids.buyerA);
    await addToCart({ userId: ids.buyerA }, { paintingId: id, quantity: 1 });
    const quote = await getQuote(ids.buyerA, ids.addressA, CODE("BIG"));
    const shipping = (await readAllSettings())["shipping.bihar"];
    expect(quote.discount).toBe(Math.min(1_000_000, 1_000_000 + shipping - 100));
    expect(quote.total).toBeGreaterThanOrEqual(100);
    await emptyCart(ids.buyerA);
  });

  it("an unknown code says so", async () => {
    const id = await painting("unknown", 1_000_000);
    await emptyCart(ids.buyerB);
    await addToCart({ userId: ids.buyerB }, { paintingId: id, quantity: 1 });
    expect((await getQuote(ids.buyerB, ids.addressB, "NOSUCHCODE")).couponProblem).toBe("notFound");
    await emptyCart(ids.buyerB);
  });

  it("the database refuses a discount that does not add up", async () => {
    await expect(
      prisma.order.create({
        data: {
          orderNumber: `ZZ-${run}-BAD`,
          userId: ids.buyerA,
          addressSnapshot: {},
          shippingZone: "BIHAR",
          subtotal: 100_000,
          shippingCharge: 0,
          discount: 10_000,
          total: 100_000,
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.painting.update({
        where: { id: await painting("bad-offer", 100_000) },
        data: { offerPrice: 200_000 },
      }),
    ).rejects.toThrow();
  });
});
