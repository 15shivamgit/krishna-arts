import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import type { CouponInput } from "@/lib/validations/coupon";

// Admin > Coupons (owner request 2026-10-18). The rules are checked at checkout
// (services/checkout.ts, lib/coupons.ts); a use is an order with the coupon that is not cancelled.

export interface AdminCoupon {
  id: string;
  code: string;
  note: string | null;
  kind: "PERCENT" | "FLAT";
  value: number;
  maxDiscount: number | null;
  minOrder: number | null;
  startsAt: string | null;
  endsAt: string | null;
  firstOrderOnly: boolean;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  isActive: boolean;
  /** Orders using it that are not cancelled. */
  uses: number;
}

const NOT_FOUND = "This coupon does not exist or was deleted.";
const CODE_TAKEN = "A coupon with this code already exists.";

export async function listAdminCoupons(): Promise<AdminCoupon[]> {
  const rows = await getPrisma().coupon.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    include: { _count: { select: { orders: { where: { status: { not: "CANCELLED" } } } } } },
  });
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    note: row.note,
    kind: row.kind,
    value: row.value,
    maxDiscount: row.maxDiscount,
    minOrder: row.minOrder,
    startsAt: row.startsAt?.toISOString() ?? null,
    endsAt: row.endsAt?.toISOString() ?? null,
    firstOrderOnly: row.firstOrderOnly,
    usageLimit: row.usageLimit,
    perCustomerLimit: row.perCustomerLimit,
    isActive: row.isActive,
    uses: row._count.orders,
  }));
}

function rethrowCode(error: unknown): never {
  if (isUniqueViolation(error, "code")) {
    throw new AppError("CONFLICT", CODE_TAKEN, { fields: { code: CODE_TAKEN } });
  }
  throw error;
}

export async function createCoupon(input: CouponInput): Promise<{ id: string }> {
  return getPrisma()
    .coupon.create({ data: input, select: { id: true } })
    .catch(rethrowCode);
}

/** Changes apply to new orders only; placed orders keep the code and discount they got. */
export async function updateCoupon(id: string, input: CouponInput): Promise<{ id: string }> {
  const prisma = getPrisma();
  if (!(await prisma.coupon.findUnique({ where: { id }, select: { id: true } }))) {
    throw new AppError("NOT_FOUND", NOT_FOUND);
  }
  return prisma.coupon
    .update({ where: { id }, data: input, select: { id: true } })
    .catch(rethrowCode);
}

export async function setCouponActive(id: string, isActive: boolean): Promise<void> {
  const updated = await getPrisma().coupon.updateMany({ where: { id }, data: { isActive } });
  if (updated.count === 0) throw new AppError("NOT_FOUND", NOT_FOUND);
}

/** Only a coupon no order has used can be deleted; a used one is switched off instead. */
export async function deleteCoupon(id: string): Promise<void> {
  const prisma = getPrisma();
  const coupon = await prisma.coupon.findUnique({
    where: { id },
    select: { _count: { select: { orders: true } } },
  });
  if (!coupon) throw new AppError("NOT_FOUND", NOT_FOUND);
  if (coupon._count.orders > 0) {
    throw new AppError(
      "CONFLICT",
      `This coupon was used in ${coupon._count.orders} order${coupon._count.orders === 1 ? "" : "s"}, so it stays for your records. Switch it off instead.`,
    );
  }
  await prisma.coupon.delete({ where: { id } });
}
