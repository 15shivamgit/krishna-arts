// Coupon rules (owner request 2026-10-18), kept free of the database so they are easy to test.
// The checkout service gathers the counts and calls these inside its transaction. Money is paise.

export type CouponKindValue = "PERCENT" | "FLAT";

export interface CouponRule {
  kind: CouponKindValue;
  /** PERCENT: 1-90; FLAT: paise. */
  value: number;
  maxDiscount: number | null;
  minOrder: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  firstOrderOnly: boolean;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  isActive: boolean;
}

/** Why a coupon cannot be used; each has a message for the buyer (errors.coupon.*). */
export type CouponProblem =
  | "notFound"
  | "inactive"
  | "notStarted"
  | "expired"
  | "firstOrderOnly"
  | "usedUp"
  | "alreadyUsed"
  | "onlyOfferItems"
  | "minOrder";

export interface CouponContext {
  now: Date;
  /** Value of the paintings the coupon may apply to (those not on offer). */
  eligibleSubtotal: number;
  /** The buyer has another order that is not cancelled. */
  hasPreviousOrder: boolean;
  /** Orders using this coupon that are not cancelled: by everyone, and by this buyer. */
  totalUses: number;
  customerUses: number;
}

/** Upper-case, without spaces: "diwali 10" → "DIWALI10". */
export function normalizeCouponCode(code: string): string {
  return code.replace(/\s+/g, "").toUpperCase();
}

/** The first rule the coupon fails, in the order a buyer would want to hear it; null = usable. */
export function couponProblem(rule: CouponRule, context: CouponContext): CouponProblem | null {
  if (!rule.isActive) return "inactive";
  if (rule.startsAt && context.now < rule.startsAt) return "notStarted";
  if (rule.endsAt && context.now >= rule.endsAt) return "expired";
  if (rule.usageLimit !== null && context.totalUses >= rule.usageLimit) return "usedUp";
  if (rule.perCustomerLimit !== null && context.customerUses >= rule.perCustomerLimit) {
    return "alreadyUsed";
  }
  if (rule.firstOrderOnly && context.hasPreviousOrder) return "firstOrderOnly";
  if (context.eligibleSubtotal <= 0) return "onlyOfferItems";
  if (rule.minOrder !== null && context.eligibleSubtotal < rule.minOrder) return "minOrder";
  return null;
}

/**
 * The discount in paise, in whole rupees: a percentage of the eligible paintings (capped by
 * maxDiscount) or a flat amount, never more than the eligible paintings or than `ceiling` (the
 * caller keeps at least ₹1 to pay, the payment gateway's minimum).
 */
export function couponDiscount(
  rule: CouponRule,
  eligibleSubtotal: number,
  ceiling: number,
): number {
  const raw =
    rule.kind === "PERCENT"
      ? Math.floor((eligibleSubtotal * rule.value) / 100)
      : Math.min(rule.value, eligibleSubtotal);
  const capped =
    rule.kind === "PERCENT" && rule.maxDiscount !== null ? Math.min(raw, rule.maxDiscount) : raw;
  const wholeRupees =
    Math.floor(Math.min(capped, eligibleSubtotal, Math.max(ceiling, 0)) / 100) * 100;
  return Math.max(wholeRupees, 0);
}
