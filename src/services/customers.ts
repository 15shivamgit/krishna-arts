import type { Prisma } from "@/generated/prisma/client";
import { runTransaction } from "@/lib/db-transaction";
import { AppError } from "@/lib/errors";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";
import type { AdminCustomerQuery } from "@/lib/validations/orders";

// Customers and admins (06-admin-module.md, module 9). Accounts are never deleted (orders keep
// pointing at them); they are deactivated. Guards: nobody changes their own role or switches
// themselves off, and the last active admin can never be removed or deactivated.

export interface AdminCustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN";
  isActive: boolean;
  orders: number;
  /** Paid, not refunded orders (paise). */
  totalSpent: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export function adminCustomerWhere(
  query: Omit<AdminCustomerQuery, "cursor" | "limit">,
): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};
  if (query.role) where.role = query.role;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search } },
      { email: { contains: query.search.toLowerCase() } },
      { phone: { contains: query.search.replace(/\s/g, "") } },
    ];
  }
  return where;
}

async function spending(
  userIds: string[],
): Promise<Map<string, { orders: number; spent: number }>> {
  if (userIds.length === 0) return new Map();
  const prisma = getPrisma();
  const [counts, sums] = await Promise.all([
    prisma.order.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds } },
      _count: { _all: true },
    }),
    prisma.order.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds }, paymentStatus: "PAID" },
      _sum: { total: true },
    }),
  ]);
  const result = new Map<string, { orders: number; spent: number }>();
  for (const row of counts) result.set(row.userId, { orders: row._count._all, spent: 0 });
  for (const row of sums) {
    const entry = result.get(row.userId) ?? { orders: 0, spent: 0 };
    entry.spent = row._sum.total ?? 0;
    result.set(row.userId, entry);
  }
  return result;
}

export async function listAdminCustomers(
  query: AdminCustomerQuery,
): Promise<Page<AdminCustomerRow>> {
  const rows = await getPrisma().user.findMany({
    where: adminCustomerWhere(query),
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
      lastLoginAt: true,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  const totals = await spending(page.items.map((row) => row.id));
  return {
    items: page.items.map((row) => ({
      ...row,
      orders: totals.get(row.id)?.orders ?? 0,
      totalSpent: totals.get(row.id)?.spent ?? 0,
      createdAt: row.createdAt.toISOString(),
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    })),
    meta: page.meta,
  };
}

export interface AdminCustomerDetail extends AdminCustomerRow {
  addresses: {
    id: string;
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    pincode: string;
    country: string;
    isDefault: boolean;
  }[];
  orderList: {
    id: string;
    orderNumber: string;
    createdAt: string;
    total: number;
    status: string;
    paymentStatus: string;
  }[];
  customRequests: { id: string; requestNumber: string; createdAt: string; status: string }[];
}

export async function getAdminCustomer(id: string): Promise<AdminCustomerDetail> {
  const user = await getPrisma().user.findUnique({
    where: { id },
    include: {
      addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
      orders: { orderBy: { createdAt: "desc" }, take: 50 },
      customRequests: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!user) throw new AppError("NOT_FOUND", "This customer does not exist.");
  const totals = (await spending([id])).get(id);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    orders: totals?.orders ?? 0,
    totalSpent: totals?.spent ?? 0,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    addresses: user.addresses.map((address) => ({
      id: address.id,
      fullName: address.fullName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      country: address.country,
      isDefault: address.isDefault,
    })),
    orderList: user.orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt.toISOString(),
      total: order.total,
      status: order.status,
      paymentStatus: order.paymentStatus,
    })),
    customRequests: user.customRequests.map((request) => ({
      id: request.id,
      requestNumber: request.requestNumber,
      createdAt: request.createdAt.toISOString(),
      status: request.status,
    })),
  };
}

const LAST_ADMIN = "This is the last active admin. Make someone else an admin first.";

type CustomerChange = { isActive?: boolean | undefined; role?: "CUSTOMER" | "ADMIN" | undefined };

/** True when the change takes away an active admin (demotion or deactivation). */
export function removesActiveAdmin(
  current: { role: "CUSTOMER" | "ADMIN"; isActive: boolean },
  change: CustomerChange,
): boolean {
  return (
    current.role === "ADMIN" &&
    current.isActive &&
    (change.role === "CUSTOMER" || change.isActive === false)
  );
}

/** The reason a role/active change is refused, or null when it is allowed (pure, unit tested). */
export function customerChangeProblem(input: {
  actorId: string;
  targetId: string;
  current: { role: "CUSTOMER" | "ADMIN"; isActive: boolean };
  change: CustomerChange;
  activeAdmins: number;
}): string | null {
  const self = input.actorId === input.targetId;
  if (self && input.change.role === "CUSTOMER") {
    return "You cannot remove your own admin role. Ask another admin.";
  }
  if (self && input.change.isActive === false) return "You cannot deactivate your own account.";
  if (removesActiveAdmin(input.current, input.change) && input.activeAdmins <= 1) return LAST_ADMIN;
  return null;
}

/** Activate/deactivate an account or change its role, with the self and last-admin guards. */
export async function updateCustomer(
  id: string,
  change: CustomerChange,
  actorId: string,
): Promise<{ isActive: boolean; role: "CUSTOMER" | "ADMIN" }> {
  return runTransaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id },
      select: { role: true, isActive: true },
    });
    if (!user) throw new AppError("NOT_FOUND", "This customer does not exist.");
    // A locking read: two admins demoting each other at the same moment queue here, and the
    // second sees the first change, so the shop can never end up without an admin.
    const activeAdmins = removesActiveAdmin(user, change)
      ? (
          await tx.$queryRaw<{ id: string }[]>`
            SELECT id FROM users WHERE role = 'ADMIN' AND isActive = true FOR UPDATE`
        ).length
      : Number.POSITIVE_INFINITY;
    const problem = customerChangeProblem({
      actorId,
      targetId: id,
      current: user,
      change,
      activeAdmins,
    });
    if (problem) throw new AppError("CONFLICT", problem);
    return tx.user.update({
      where: { id },
      data: {
        ...(change.isActive !== undefined ? { isActive: change.isActive } : {}),
        ...(change.role !== undefined ? { role: change.role } : {}),
        // Signs the person out everywhere: sessions issued before this are rejected.
        ...(change.isActive === false || change.role !== undefined
          ? { passwordChangedAt: new Date() }
          : {}),
      },
      select: { isActive: true, role: true },
    });
  });
}
