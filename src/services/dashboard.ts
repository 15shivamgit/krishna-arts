import { unstable_cache } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { getEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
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
  chart: { day: string; total: number }[];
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
  const chartStart = istDayStartBefore(now, 29);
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

  const byDay = new Map<string, number>();
  let today = 0;
  let month = 0;
  let allTime = 0;
  for (const sale of allSales) {
    const key = istDay(sale.at);
    allTime += sale.amount;
    if (key === todayKey) today += sale.amount;
    if (key.startsWith(monthKey)) month += sale.amount;
    if (sale.at >= chartStart) byDay.set(key, (byDay.get(key) ?? 0) + sale.amount);
  }
  const chart = Array.from({ length: 30 }, (_, index) => {
    const day = istDay(new Date(chartStart.getTime() + index * DAY_MS + 12 * 3600_000));
    return { day, total: byDay.get(day) ?? 0 };
  });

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
    chart,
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
