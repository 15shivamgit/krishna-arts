import "dotenv/config";
import { pathToFileURL } from "node:url";
import type { Prisma } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";
import { toPaise } from "@/lib/money";
import { hashPassword, isWeakPassword } from "@/lib/password";
import { getPrisma } from "@/lib/prisma";
import { SETTING_DEFINITIONS, SETTING_KEYS, type SettingKey } from "@/lib/settings-schema";
import { formatSize } from "@/lib/size";
import { formatSequence, istYear, sequenceName, type SequenceKind } from "@/services/sequences";
import { SEED_CATEGORIES, SEED_PAINTINGS } from "./seed-data/catalog";
import { SEED_BLOG_POSTS } from "./seed-data/blog";
import { SEED_BANNERS, SEED_MEDIA, SEED_TESTIMONIALS } from "./seed-data/content";
import {
  DEV_CUSTOM_REQUESTS,
  DEV_CUSTOMERS,
  DEV_MESSAGES,
  DEV_ORDERS,
  type DevCustomerKey,
  type DevCustomRequest,
  type DevOrder,
} from "./seed-data/dev";

// Idempotent seed (docs/specs/12-backend-conventions.md): every record is looked up by a natural
// key (email, slug, order number, title) and CREATED ONLY IF MISSING. Existing rows are never
// changed, so re-running after the owners edited data in the admin panel is safe.
// Development data (customers, orders, custom requests, messages) is skipped in production.
// Usage: npm run db:seed (or npm run db:reset in development for a clean slate).

const prisma = getPrisma();
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number, extraHours = 0) =>
  new Date(Date.now() - days * DAY + extraHours * 3600_000);

type Log = (message: string) => void;

export interface SeedOptions {
  /** Seed development data. Defaults to NODE_ENV !== "production". */
  dev?: boolean;
  log?: Log;
}

// ---------- Accounts and settings ----------

async function seedAdmin(
  log: Log,
  isProduction: boolean,
): Promise<{ email: string; password: string }> {
  const env = getEnv();
  const email = env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      "Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env to seed the first admin.",
    );
  }
  if (password.length < (isProduction ? 12 : 8) || isWeakPassword(password, { email })) {
    throw new Error(
      `SEED_ADMIN_PASSWORD is too weak (min ${isProduction ? 12 : 8} characters, not a common password).`,
    );
  }
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    log(`admin: ${email} already exists (password unchanged)`);
  } else {
    await prisma.user.create({
      data: {
        email,
        name: "Krishna Arts Admin",
        role: "ADMIN",
        passwordHash: await hashPassword(password),
      },
    });
    log(`admin: created ${email}`);
  }
  return { email, password };
}

async function seedSettings(log: Log, adminEmail: string): Promise<void> {
  let created = 0;
  for (const key of SETTING_KEYS) {
    const definition = SETTING_DEFINITIONS[key];
    // Fail loudly rather than store a default that its own schema rejects.
    definition.schema.parse(definition.default);
    const value: unknown =
      key === ("notify.adminEmails" satisfies SettingKey) ? [adminEmail] : definition.default;
    const existing = await prisma.setting.findUnique({ where: { key }, select: { key: true } });
    if (existing) continue;
    await prisma.setting.create({ data: { key, value: value as Prisma.InputJsonValue } });
    created += 1;
  }
  log(`settings: ${created} created, ${SETTING_KEYS.length - created} already present`);
}

// ---------- Catalog ----------

async function seedCatalog(log: Log, soldByDevOrders: Set<string>): Promise<Map<string, string>> {
  const categoryIds = new Map<string, string>();
  for (const category of SEED_CATEGORIES) {
    const existing = await prisma.category.findUnique({
      where: { slug: category.slug },
      select: { id: true },
    });
    const row =
      existing ??
      (await prisma.category.create({
        data: {
          slug: category.slug,
          nameEn: category.nameEn,
          nameHi: category.nameHi,
          imageUrl: category.image,
          sortOrder: category.sortOrder,
        },
        select: { id: true },
      }));
    categoryIds.set(category.slug, row.id);
  }

  const paintingIds = new Map<string, string>();
  let created = 0;
  for (const painting of SEED_PAINTINGS) {
    const existing = await prisma.painting.findUnique({
      where: { slug: painting.slug },
      select: { id: true },
    });
    if (existing) {
      paintingIds.set(painting.slug, existing.id);
      continue;
    }
    const categoryId = categoryIds.get(painting.category);
    if (!categoryId) throw new Error(`Unknown category ${painting.category} for ${painting.slug}`);
    const sold = painting.stock === 0;
    const row = await prisma.painting.create({
      data: {
        slug: painting.slug,
        titleEn: painting.titleEn,
        titleHi: painting.titleHi,
        descriptionEn: painting.descriptionEn,
        descriptionHi: painting.descriptionHi,
        categoryId,
        price: toPaise(String(painting.priceRupees)),
        widthCm: painting.widthCm,
        heightCm: painting.heightCm,
        material: painting.material,
        isFramed: painting.isFramed,
        weightGrams: painting.weightGrams,
        dispatchDays: painting.dispatchDays,
        stock: painting.stock,
        isFeatured: painting.isFeatured,
        images: {
          create: [
            {
              url: `/placeholders/painting-${painting.palette}.webp`,
              alt: painting.titleEn,
              sortOrder: 0,
            },
            {
              url: `/placeholders/painting-${painting.palette}-detail.webp`,
              alt: `${painting.titleEn}, detail`,
              sortOrder: 1,
            },
          ],
        },
        stockMovements: {
          create: [
            { change: 1, reason: "INITIAL", note: "Seeded sample painting" },
            // A sold sample without a dev order to explain it was "sold at a mela".
            ...(sold && !soldByDevOrders.has(painting.slug)
              ? [{ change: -1, reason: "SOLD_OFFLINE" as const, note: "Sample: sold at a mela" }]
              : []),
          ],
        },
      },
      select: { id: true },
    });
    paintingIds.set(painting.slug, row.id);
    created += 1;
  }
  log(`catalog: ${SEED_CATEGORIES.length} categories, ${created} paintings created`);
  return paintingIds;
}

// ---------- Content ----------

async function seedContent(log: Log): Promise<void> {
  for (const banner of SEED_BANNERS) {
    const existing = await prisma.banner.findFirst({
      where: { imageUrl: banner.imageUrl },
      select: { id: true },
    });
    if (!existing) await prisma.banner.create({ data: banner });
  }
  for (const item of SEED_MEDIA) {
    const existing = await prisma.mediaItem.findFirst({
      where: { titleEn: item.titleEn },
      select: { id: true },
    });
    if (!existing) {
      await prisma.mediaItem.create({
        data: { ...item, imageUrl: "/placeholders/media.webp", date: new Date(item.date) },
      });
    }
  }
  for (const testimonial of SEED_TESTIMONIALS) {
    const existing = await prisma.testimonial.findFirst({
      where: { name: testimonial.name },
      select: { id: true },
    });
    if (!existing) await prisma.testimonial.create({ data: testimonial });
  }
  // Blog samples only go into an empty blog: a fresh site gets examples, and posts the owners
  // deleted or replaced never come back.
  if ((await prisma.blogPost.count()) === 0) {
    for (const post of SEED_BLOG_POSTS) {
      const { images, publishedAt, ...data } = post;
      await prisma.blogPost.create({
        data: {
          ...data,
          publishedAt: new Date(`${publishedAt}T00:00:00Z`),
          images: { create: images.map((url, sortOrder) => ({ url, sortOrder })) },
        },
      });
    }
  }
  log(
    `content: ${SEED_BANNERS.length} banners, ${SEED_MEDIA.length} media, ${SEED_TESTIMONIALS.length} testimonials, blog samples ensured`,
  );
}

// ---------- Development data ----------

async function seedDevCustomers(
  log: Log,
  password: string,
): Promise<Map<DevCustomerKey, { id: string; address: Prisma.InputJsonValue }>> {
  const result = new Map<DevCustomerKey, { id: string; address: Prisma.InputJsonValue }>();
  const passwordHash = await hashPassword(password);
  for (const customer of DEV_CUSTOMERS) {
    const existing = await prisma.user.findUnique({
      where: { email: customer.email },
      select: { id: true },
    });
    const row =
      existing ??
      (await prisma.user.create({
        data: {
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          passwordHash,
          addresses: { create: { ...customer.address, isDefault: true } },
        },
        select: { id: true },
      }));
    result.set(customer.key, { id: row.id, address: customer.address });
  }
  log(`dev: ${DEV_CUSTOMERS.length} customers ensured (password = SEED_ADMIN_PASSWORD)`);
  return result;
}

function zoneFor(country: string, state: string): "BIHAR" | "REST_OF_INDIA" | "INTERNATIONAL" {
  if (country !== "IN") return "INTERNATIONAL";
  return state.trim().toLowerCase() === "bihar" ? "BIHAR" : "REST_OF_INDIA";
}

const SHIPPING_DEFAULT_PAISE = {
  BIHAR: SETTING_DEFINITIONS["shipping.bihar"].default,
  REST_OF_INDIA: SETTING_DEFINITIONS["shipping.restOfIndia"].default,
  INTERNATIONAL: SETTING_DEFINITIONS["shipping.international"].default,
} as const;

const ORDER_FLOW = ["PENDING", "PLACED", "PACKED", "SHIPPED", "DELIVERED"] as const;

/** Raises a counter to at least `value` so real numbering continues after the seeded rows. */
async function ensureCounterAtLeast(kind: SequenceKind, value: number): Promise<void> {
  const name = sequenceName(kind, istYear());
  const counter = await prisma.sequenceCounter.findUnique({ where: { name } });
  if (!counter) await prisma.sequenceCounter.create({ data: { name, lastNumber: value } });
  else if (counter.lastNumber < value)
    await prisma.sequenceCounter.update({ where: { name }, data: { lastNumber: value } });
}

async function seedDevOrder(
  spec: DevOrder,
  customer: { id: string; address: Prisma.InputJsonValue },
  paintingId: string,
): Promise<boolean> {
  const year = istYear();
  const orderNumber = formatSequence("order", year, spec.number);
  if (await prisma.order.findUnique({ where: { orderNumber }, select: { id: true } })) return false;

  const painting = await prisma.painting.findUniqueOrThrow({
    where: { id: paintingId },
    select: {
      slug: true,
      titleEn: true,
      price: true,
      widthCm: true,
      heightCm: true,
      material: true,
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
    },
  });
  const address = customer.address as { country: string; state: string };
  const zone = zoneFor(address.country, address.state);
  const shippingCharge = SHIPPING_DEFAULT_PAISE[zone];
  const createdAt = daysAgo(spec.createdDaysAgo);
  const at = (step: number) => new Date(createdAt.getTime() + step * DAY * 0.9 + 15 * 60_000);

  // Status path and timestamps.
  const reached = spec.status === "CANCELLED" ? 1 : ORDER_FLOW.indexOf(spec.status);
  const history: Prisma.OrderStatusHistoryCreateWithoutOrderInput[] = [];
  for (let step = 0; step <= reached; step += 1) {
    history.push({
      fromStatus: step === 0 ? null : ORDER_FLOW[step - 1],
      toStatus: ORDER_FLOW[step]!,
      note: step === 0 ? "Order created" : step === 1 ? "Payment received" : null,
      changedBy: step <= 1 ? "system" : "admin",
      createdAt: step === 0 ? createdAt : at(step),
    });
  }
  if (spec.status === "CANCELLED") {
    history.push(
      {
        fromStatus: "PLACED",
        toStatus: "CANCELLED",
        note: spec.cancelReason ?? null,
        changedBy: "admin",
        createdAt: at(2),
      },
      {
        fromStatus: "CANCELLED",
        toStatus: "CANCELLED",
        note: "[internal] Refunded in Razorpay dashboard",
        changedBy: "admin",
        createdAt: at(2.2),
      },
    );
  }
  const paid = spec.status !== "PENDING";
  const delivered = spec.status === "DELIVERED";

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: customer.id,
        status: spec.status,
        paymentStatus: spec.status === "CANCELLED" ? "REFUNDED" : paid ? "PAID" : "PENDING",
        addressSnapshot: customer.address,
        shippingZone: zone,
        subtotal: painting.price,
        shippingCharge,
        total: painting.price + shippingCharge,
        courierName: spec.courierName ?? null,
        trackingNumber: spec.trackingNumber ?? null,
        placedAt: paid ? at(1) : null,
        packedAt: reached >= 2 ? at(2) : null,
        shippedAt: reached >= 3 ? at(3) : null,
        deliveredAt: reached >= 4 ? at(4) : null,
        cancelledAt: spec.status === "CANCELLED" ? at(2) : null,
        cancelReason: spec.cancelReason ?? null,
        createdAt,
        items: {
          create: {
            paintingId,
            titleSnapshot: painting.titleEn,
            slugSnapshot: painting.slug,
            imageSnapshot: painting.images[0]?.url ?? null,
            sizeSnapshot: formatSize(Number(painting.widthCm), Number(painting.heightCm)),
            materialSnapshot: painting.material,
            unitPrice: painting.price,
            quantity: 1,
            certificateNumber: delivered ? formatSequence("certificate", year, spec.number) : null,
          },
        },
        payments: {
          create: {
            kind: "FULL",
            status: spec.status === "CANCELLED" ? "REFUNDED" : paid ? "PAID" : "PENDING",
            amount: painting.price + shippingCharge,
            razorpayOrderId: `order_DEV${orderNumber.replace(/\D/g, "")}`,
            razorpayPaymentId: paid ? `pay_DEV${orderNumber.replace(/\D/g, "")}` : null,
            paidAt: paid ? at(1) : null,
            createdAt,
          },
        },
        history: { create: history },
      },
      select: { id: true },
    });
    // Placing an order reserves the painting (Phase 7), so an unpaid order holds its stock too.
    if (paid || spec.status === "PENDING") {
      if (spec.status === "PENDING") {
        await tx.painting.update({ where: { id: paintingId }, data: { stock: { decrement: 1 } } });
      }
      await tx.stockMovement.create({
        data: {
          paintingId,
          change: -1,
          reason: "SALE",
          orderId: order.id,
          note: `Order ${orderNumber}`,
          createdAt: paid ? at(1) : createdAt,
        },
      });
    }
    if (spec.status === "CANCELLED") {
      await tx.stockMovement.create({
        data: {
          paintingId,
          change: 1,
          reason: "CANCEL_RESTORE",
          orderId: order.id,
          note: `Order ${orderNumber} cancelled`,
          createdAt: at(2),
        },
      });
    }
  });
  return true;
}

const CUSTOM_FLOW = [
  "REQUESTED",
  "QUOTED",
  "ACCEPTED",
  "IN_PROGRESS",
  "READY",
  "SHIPPED",
  "DELIVERED",
] as const;

async function seedDevCustomRequest(spec: DevCustomRequest, customerId: string): Promise<boolean> {
  const year = istYear();
  const requestNumber = formatSequence("custom", year, spec.number);
  if (await prisma.customRequest.findUnique({ where: { requestNumber }, select: { id: true } }))
    return false;

  const createdAt = daysAgo(spec.createdDaysAgo);
  const at = (step: number) => new Date(createdAt.getTime() + step * DAY * 2);
  const quote = spec.quoteRupees ? toPaise(String(spec.quoteRupees)) : null;
  const advance =
    quote !== null && spec.advancePercent !== undefined
      ? Math.round((quote * spec.advancePercent) / 100)
      : null;

  const history: Prisma.CustomRequestHistoryCreateWithoutRequestInput[] = [];
  if (spec.status === "DECLINED") {
    history.push(
      { fromStatus: null, toStatus: "REQUESTED", changedBy: "system", createdAt },
      {
        fromStatus: "REQUESTED",
        toStatus: "QUOTED",
        note: "Quote sent",
        changedBy: "admin",
        createdAt: at(1),
      },
      {
        fromStatus: "QUOTED",
        toStatus: "DECLINED",
        note: spec.declineReason ?? null,
        changedBy: "customer",
        createdAt: at(2),
      },
    );
  } else if (spec.status === "CANCELLED") {
    history.push(
      { fromStatus: null, toStatus: "REQUESTED", changedBy: "system", createdAt },
      {
        fromStatus: "REQUESTED",
        toStatus: "CANCELLED",
        note: spec.cancelReason ?? null,
        changedBy: "admin",
        createdAt: at(1),
      },
    );
  } else {
    const reached = CUSTOM_FLOW.indexOf(spec.status);
    for (let step = 0; step <= reached; step += 1) {
      history.push({
        fromStatus: step === 0 ? null : CUSTOM_FLOW[step - 1],
        toStatus: CUSTOM_FLOW[step]!,
        note: step === 1 ? "Quote sent" : step === 2 ? "Advance received" : null,
        changedBy: step === 0 ? "system" : step === 2 ? "system" : "admin",
        createdAt: step === 0 ? createdAt : at(step),
      });
    }
  }

  const payments: Prisma.PaymentCreateWithoutCustomRequestInput[] = (spec.paid ?? []).map(
    (kind, index) => {
      const amount =
        kind === "FULL"
          ? (quote ?? 0)
          : kind === "ADVANCE"
            ? (advance ?? 0)
            : (quote ?? 0) - (advance ?? 0);
      const ref = `${requestNumber.replace(/\D/g, "")}${index}`;
      return {
        kind,
        status: "PAID",
        amount,
        razorpayOrderId: `order_DEVC${ref}`,
        razorpayPaymentId: `pay_DEVC${ref}`,
        paidAt: at(kind === "BALANCE" ? 5 : 2),
        createdAt: at(kind === "BALANCE" ? 5 : 2),
      };
    },
  );

  const reachedShipped = spec.status === "SHIPPED" || spec.status === "DELIVERED";
  await prisma.customRequest.create({
    data: {
      requestNumber,
      userId: customerId,
      description: spec.description,
      size: spec.size,
      colors: spec.colors,
      budgetMin: toPaise(String(spec.budgetMinRupees)),
      budgetMax: toPaise(String(spec.budgetMaxRupees)),
      neededBy: new Date(createdAt.getTime() + spec.neededInDays * DAY),
      status: spec.status,
      quotedPrice: quote,
      advancePercent: spec.advancePercent ?? null,
      estimatedDays: spec.estimatedDays ?? null,
      adminMessage: spec.adminMessage ?? null,
      declineReason: spec.declineReason ?? null,
      cancelReason: spec.cancelReason ?? null,
      courierName: spec.courierName ?? null,
      trackingNumber: spec.trackingNumber ?? null,
      quotedAt: quote ? at(1) : null,
      acceptedAt: spec.paid?.length ? at(2) : null,
      shippedAt: reachedShipped ? at(5) : null,
      deliveredAt: spec.status === "DELIVERED" ? at(6) : null,
      createdAt,
      images: { create: [{ url: "/placeholders/reference.webp", sortOrder: 0 }] },
      payments: { create: payments },
      history: { create: history },
    },
  });
  return true;
}

async function seedDevData(
  log: Log,
  password: string,
  paintingIds: Map<string, string>,
): Promise<void> {
  const customers = await seedDevCustomers(log, password);

  let orders = 0;
  for (const spec of DEV_ORDERS) {
    const customer = customers.get(spec.customer);
    const paintingId = paintingIds.get(spec.painting);
    if (!customer || !paintingId)
      throw new Error(`Dev order ${spec.number}: missing customer or painting`);
    if (await seedDevOrder(spec, customer, paintingId)) orders += 1;
  }
  await ensureCounterAtLeast("order", Math.max(...DEV_ORDERS.map((o) => o.number)));
  await ensureCounterAtLeast(
    "certificate",
    Math.max(...DEV_ORDERS.filter((o) => o.status === "DELIVERED").map((o) => o.number)),
  );

  let requests = 0;
  for (const spec of DEV_CUSTOM_REQUESTS) {
    const customer = customers.get(spec.customer);
    if (!customer) throw new Error(`Dev custom request ${spec.number}: missing customer`);
    if (await seedDevCustomRequest(spec, customer.id)) requests += 1;
  }
  await ensureCounterAtLeast("custom", Math.max(...DEV_CUSTOM_REQUESTS.map((r) => r.number)));

  let messages = 0;
  for (const message of DEV_MESSAGES) {
    const { daysAgo: age, ...data } = message;
    const existing = await prisma.contactMessage.findFirst({
      where: { email: data.email, message: data.message },
      select: { id: true },
    });
    if (!existing) {
      await prisma.contactMessage.create({ data: { ...data, createdAt: daysAgo(age) } });
      messages += 1;
    }
  }
  log(`dev: ${orders} orders, ${requests} custom requests, ${messages} messages created`);
}

// ---------- Entry ----------

export async function runSeed(options: SeedOptions = {}): Promise<void> {
  const env = getEnv();
  const isProduction = env.NODE_ENV === "production";
  const dev = options.dev ?? !isProduction;
  const log = options.log ?? ((message: string) => console.warn(message));
  if (dev && isProduction) throw new Error("Development data cannot be seeded in production.");

  const admin = await seedAdmin(log, isProduction);
  await seedSettings(log, admin.email);
  const soldByDevOrders = new Set(
    dev
      ? DEV_ORDERS.filter((o) => o.status !== "PENDING" && o.status !== "CANCELLED").map(
          (o) => o.painting,
        )
      : [],
  );
  const paintingIds = await seedCatalog(log, soldByDevOrders);
  await seedContent(log);
  if (dev) await seedDevData(log, admin.password, paintingIds);
}

const isEntryPoint =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntryPoint) {
  runSeed()
    .then(() => console.warn("Seed finished."))
    .catch((error: unknown) => {
      console.error("Seed failed:", error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
