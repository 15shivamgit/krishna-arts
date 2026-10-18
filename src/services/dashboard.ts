import { unstable_cache } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { getEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { bucketOf, rangeBuckets, type ReportRange } from "@/lib/report-range";
import { isSampleValue, OWNER_KEYS, type SettingKey } from "@/lib/settings-schema";
import { readAllSettings } from "@/services/settings";

// Admin dashboard (06-admin-module.md, module 1). Sales = paid orders that are not cancelled
// (by the time they were paid) plus paid custom-order payments. Days are India days. Cached 60 s
// and on the `dashboard` tag, which every order, painting and message change revalidates.

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** "2026-10-16" for the India calendar day of an instant. */
export function istDay(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Start of the India day `daysAgo` days before `now`, as a UTC instant. */
export function istDayStartBefore(now: Date, daysAgo: number): Date {
  const day = istDay(new Date(now.getTime() - daysAgo * DAY_MS));
  return new Date(`${day}T00:00:00.000+05:30`);
}

export interface DashboardData {
  sales: { today: number; month: number; allTime: number };
  ordersToPack: number;
  customWaitingQuote: number;
  customWaitingWork: number;
  unreadMessages: number;
  paintingsAvailable: number;
  paintingsSold: number;
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    total: number;
    status: string;
    createdAt: string;
  }[];
  recentCustom: {
    id: string;
    requestNumber: string;
    customerName: string;
    status: string;
    createdAt: string;
  }[];
  warnings: { text: string; href: string }[];
}

const SETTING_LABELS: Partial<Record<SettingKey, string>> = {
  "site.whatsappNumber": "WhatsApp number",
  "site.phone": "Phone number",
  "site.email": "Email",
  "site.supportHours": "Hours",
  "shipping.bihar": "Shipping charge inside Bihar (placeholder, please confirm)",
  "shipping.restOfIndia": "Shipping charge for the rest of India (placeholder, please confirm)",
  "shipping.international": "International shipping charge (placeholder, please confirm)",
  "home.artistsImageUrl": "Photo of the artists",
  "certificate.artistNames": "Artist names on the certificate",
  "certificate.signatureUrl": "Signature for the certificate",
};

/** Paid sale amounts with the time they were paid (orders and custom-order payments). */
async function sales(since?: Date): Promise<{ at: Date; amount: number }[]> {
  const prisma = getPrisma();
  const [orders, payments] = await Promise.all([
    prisma.order.findMany({
      where: {
        paymentStatus: "PAID",
        status: { not: "CANCELLED" },
        placedAt: since ? { gte: since } : { not: null },
      },
      select: { placedAt: true, total: true },
    }),
    prisma.payment.findMany({
      where: {
        customRequestId: { not: null },
        status: "PAID",
        paidAt: since ? { gte: since } : { not: null },
      },
      select: { paidAt: true, amount: true },
    }),
  ]);
  return [
    ...orders.map((order) => ({ at: order.placedAt!, amount: order.total })),
    ...payments.map((payment) => ({ at: payment.paidAt!, amount: payment.amount })),
  ];
}

export async function computeDashboard(now: Date = new Date()): Promise<DashboardData> {
  const prisma = getPrisma();
  const todayKey = istDay(now);
  const monthKey = todayKey.slice(0, 7);

  const [
    allSales,
    ordersToPack,
    customWaitingQuote,
    customWaitingWork,
    unreadMessages,
    paintingsAvailable,
    paintingsSold,
    withoutImage,
    recentOrders,
    recentCustom,
    settings,
  ] = await Promise.all([
    sales(),
    prisma.order.count({ where: { status: "PLACED" } }),
    prisma.customRequest.count({ where: { status: "REQUESTED" } }),
    prisma.customRequest.count({ where: { status: "ACCEPTED" } }),
    prisma.contactMessage.count({ where: { isRead: false } }),
    prisma.painting.count({ where: { deletedAt: null, stock: { gt: 0 } } }),
    prisma.painting.count({ where: { deletedAt: null, stock: 0 } }),
    prisma.painting.count({ where: { deletedAt: null, isPublished: true, images: { none: {} } } }),
    prisma.order.findMany({
      where: { status: { not: "PENDING" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 10,
      select: {
        id: true,
        orderNumber: true,
        total: true,
        status: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    prisma.customRequest.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
      select: {
        id: true,
        requestNumber: true,
        status: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    readAllSettings(),
  ]);

  let today = 0;
  let month = 0;
  let allTime = 0;
  for (const sale of allSales) {
    const key = istDay(sale.at);
    allTime += sale.amount;
    if (key === todayKey) today += sale.amount;
    if (key.startsWith(monthKey)) month += sale.amount;
  }

  const warnings: DashboardData["warnings"] = [];
  for (const key of OWNER_KEYS) {
    const value = settings[key];
    if (value === null || value === "" || isSampleValue(value) || key.startsWith("shipping.")) {
      warnings.push({ text: `Fill in: ${SETTING_LABELS[key] ?? key}`, href: "/admin/settings" });
    }
  }
  if (withoutImage > 0) {
    warnings.push({
      text: `${withoutImage} published painting${withoutImage === 1 ? " has" : "s have"} no photo`,
      href: "/admin/paintings?published=true",
    });
  }
  const env = getEnv();
  if (!env.RAZORPAY_KEY_ID)
    warnings.push({ text: "Online payments (Razorpay) not set up", href: "/admin/settings" });
  if (!isCloudinaryConfigured())
    warnings.push({ text: "Photo upload (Cloudinary) not set up", href: "/admin/settings" });
  if (!env.EMAIL_PROVIDER)
    warnings.push({ text: "Email sending not set up", href: "/admin/settings" });

  return {
    sales: { today, month, allTime },
    ordersToPack,
    customWaitingQuote,
    customWaitingWork,
    unreadMessages,
    paintingsAvailable,
    paintingsSold,
    recentOrders: recentOrders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.user.name,
      total: order.total,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
    })),
    recentCustom: recentCustom.map((request) => ({
      id: request.id,
      requestNumber: request.requestNumber,
      customerName: request.user.name,
      status: request.status,
      createdAt: request.createdAt.toISOString(),
    })),
    warnings,
  };
}

export const getDashboard = unstable_cache(() => computeDashboard(), ["admin-dashboard"], {
  tags: [CACHE_TAGS.dashboard],
  revalidate: 60,
});

export interface SalesReport {
  /** Sales in the range: order totals plus custom-order payments, or with a category, the value
   * of that category's paintings sold (before coupons). */
  total: number;
  orders: number;
  paintingsSold: number;
  /** Average paid order (orders only). */
  averageOrder: number;
  /** Custom-order payments in the range (none with a category filter: they have no category). */
  customPayments: number;
  chart: { key: string; total: number }[];
  /** Value of the paintings sold per category, largest first (main categories; with a
   * category filter, its sub-categories). */
  byCategory: { name: string; total: number; paintings: number }[];
}

/**
 * The dashboard's filtered sales (owner request 2026-10-18): paid orders that are not cancelled,
 * by the time they were paid, plus paid custom-order payments, within `range`. A category filter
 * includes its sub-categories and counts only those paintings.
 */
export async function computeSalesReport(
  range: ReportRange,
  categoryId?: string | null,
): Promise<SalesReport> {
  const prisma = getPrisma();
  const categoryIds = categoryId
    ? [
        categoryId,
        ...(
          await prisma.category.findMany({ where: { parentId: categoryId }, select: { id: true } })
        ).map((row) => row.id),
      ]
    : null;

  const [orders, payments] = await Promise.all([
    prisma.order.findMany({
      where: {
        paymentStatus: "PAID",
        status: { not: "CANCELLED" },
        placedAt: { gte: range.from, lt: range.to },
      },
      select: {
        placedAt: true,
        total: true,
        items: {
          select: {
            quantity: true,
            unitPrice: true,
            painting: {
              select: {
                categoryId: true,
                category: { select: { nameEn: true, parent: { select: { nameEn: true } } } },
              },
            },
          },
        },
      },
    }),
    categoryIds
      ? Promise.resolve([])
      : prisma.payment.findMany({
          where: {
            customRequestId: { not: null },
            status: "PAID",
            paidAt: { gte: range.from, lt: range.to },
          },
          select: { paidAt: true, amount: true },
        }),
  ]);

  const buckets = new Map(rangeBuckets(range).map((key) => [key, 0]));
  const add = (at: Date, amount: number) => {
    const key = bucketOf(range, at);
    buckets.set(key, (buckets.get(key) ?? 0) + amount);
  };
  const categories = new Map<string, { total: number; paintings: number }>();
  let orderTotal = 0;
  let orderCount = 0;
  let paintingsSold = 0;

  for (const order of orders) {
    const items = categoryIds
      ? order.items.filter((item) => categoryIds.includes(item.painting.categoryId))
      : order.items;
    if (items.length === 0) continue;
    const value = categoryIds
      ? items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
      : order.total;
    orderTotal += value;
    orderCount += 1;
    add(order.placedAt!, value);
    for (const item of items) {
      paintingsSold += item.quantity;
      const category = item.painting.category;
      const name = categoryIds ? category.nameEn : (category.parent?.nameEn ?? category.nameEn);
      const entry = categories.get(name) ?? { total: 0, paintings: 0 };
      entry.total += item.unitPrice * item.quantity;
      entry.paintings += item.quantity;
      categories.set(name, entry);
    }
  }
  let customPayments = 0;
  for (const payment of payments) {
    customPayments += payment.amount;
    add(payment.paidAt!, payment.amount);
  }

  return {
    total: orderTotal + customPayments,
    orders: orderCount,
    paintingsSold,
    averageOrder: orderCount > 0 ? Math.round(orderTotal / orderCount) : 0,
    customPayments,
    chart: [...buckets].map(([key, total]) => ({ key, total })),
    byCategory: [...categories]
      .map(([name, entry]) => ({ name, ...entry }))
      .sort((a, b) => b.total - a.total),
  };
}
