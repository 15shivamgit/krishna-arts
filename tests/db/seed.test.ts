import { describe, expect, it } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { SETTING_KEYS } from "@/lib/settings-schema";
import { runSeed } from "../../prisma/seed";
import { SEED_PAINTINGS } from "../../prisma/seed-data/catalog";
import { DEV_CUSTOM_REQUESTS, DEV_ORDERS } from "../../prisma/seed-data/dev";
import { hasDatabase } from "../helpers/db";

async function counts() {
  const prisma = getPrisma();
  return {
    users: await prisma.user.count(),
    settings: await prisma.setting.count(),
    paintings: await prisma.painting.count(),
    images: await prisma.paintingImage.count(),
    movements: await prisma.stockMovement.count(),
    orders: await prisma.order.count(),
    payments: await prisma.payment.count(),
    customRequests: await prisma.customRequest.count(),
    messages: await prisma.contactMessage.count(),
    banners: await prisma.banner.count(),
    media: await prisma.mediaItem.count(),
    testimonials: await prisma.testimonial.count(),
  };
}

describe.skipIf(!hasDatabase)("seed", () => {
  it("is idempotent: running it twice adds nothing", async () => {
    const silent = () => undefined;
    await runSeed({ log: silent });
    const first = await counts();
    await runSeed({ log: silent });
    expect(await counts()).toEqual(first);
    expect(first.settings).toBeGreaterThanOrEqual(SETTING_KEYS.length);
    expect(first.paintings).toBeGreaterThanOrEqual(SEED_PAINTINGS.length);
  });

  it("creates one order and one custom request in every status", async () => {
    const prisma = getPrisma();
    const orderStatuses = new Set(
      (await prisma.order.findMany({ select: { status: true } })).map((o) => o.status),
    );
    for (const spec of DEV_ORDERS) expect(orderStatuses).toContain(spec.status);
    const requestStatuses = new Set(
      (await prisma.customRequest.findMany({ select: { status: true } })).map((r) => r.status),
    );
    for (const spec of DEV_CUSTOM_REQUESTS) expect(requestStatuses).toContain(spec.status);
  });

  it("keeps every painting's stock equal to the sum of its stock movements", async () => {
    const paintings = await getPrisma().painting.findMany({
      select: { slug: true, stock: true, stockMovements: { select: { change: true } } },
    });
    for (const painting of paintings) {
      const sum = painting.stockMovements.reduce((total, movement) => total + movement.change, 0);
      expect(painting.stock, painting.slug).toBe(sum);
    }
  });

  it("stores order totals as subtotal + shipping, and paid payments match the total", async () => {
    const orders = await getPrisma().order.findMany({
      select: {
        orderNumber: true,
        subtotal: true,
        shippingCharge: true,
        total: true,
        payments: true,
      },
    });
    for (const order of orders) {
      expect(order.total, order.orderNumber).toBe(order.subtotal + order.shippingCharge);
      for (const payment of order.payments) expect(payment.amount).toBe(order.total);
    }
  });

  it("gives every payment exactly one parent (order or custom request)", async () => {
    const payments = await getPrisma().payment.findMany({
      select: { orderId: true, customRequestId: true },
    });
    for (const payment of payments) {
      expect(Boolean(payment.orderId) !== Boolean(payment.customRequestId)).toBe(true);
    }
  });
});
