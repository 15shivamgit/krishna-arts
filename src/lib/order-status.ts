// Order and custom-request status rules (06-admin-module.md, modules 2 and 3). Pure functions, so
// the admin screen, the API and the tests all agree on what is allowed.
//
// Orders:   PENDING (unpaid) -> PLACED (paid) -> PACKED -> SHIPPED -> DELIVERED
//   Forward only; steps may be skipped. PENDING cannot be moved by hand (it is paid or
//   auto-cancelled). CANCELLED only through the cancel action, from PLACED or PACKED.
//   SHIPPED needs a courier name and tracking number.
//
// Custom requests: REQUESTED -> QUOTED -> ACCEPTED (advance paid) -> IN_PROGRESS -> READY ->
//   SHIPPED -> DELIVERED. Quotes are their own action; ACCEPTED and DECLINED come from the
//   customer. SHIPPED and DELIVERED need the full price paid. Cancel any time before SHIPPED.

export type OrderStatus = "PENDING" | "PLACED" | "PACKED" | "SHIPPED" | "DELIVERED" | "CANCELLED";

export const ORDER_FLOW: readonly OrderStatus[] = ["PLACED", "PACKED", "SHIPPED", "DELIVERED"];
export const ORDER_CANCELLABLE: readonly OrderStatus[] = ["PLACED", "PACKED"];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Awaiting payment",
  PLACED: "To pack",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/** Button wording in plain words (06-admin-module.md, UX rules). */
export const ORDER_ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  PACKED: "Mark as packed",
  SHIPPED: "Mark as shipped",
  DELIVERED: "Mark as delivered",
};

export function nextOrderStatuses(current: OrderStatus): OrderStatus[] {
  const index = ORDER_FLOW.indexOf(current);
  if (index === -1) return []; // PENDING, CANCELLED
  return ORDER_FLOW.slice(index + 1);
}

export function canMoveOrder(from: OrderStatus, to: OrderStatus): boolean {
  return nextOrderStatuses(from).includes(to);
}

export function isOrderCancellable(status: OrderStatus): boolean {
  return ORDER_CANCELLABLE.includes(status);
}

export type CustomStatus =
  | "REQUESTED"
  | "QUOTED"
  | "ACCEPTED"
  | "DECLINED"
  | "IN_PROGRESS"
  | "READY"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export const CUSTOM_STATUS_LABELS: Record<CustomStatus, string> = {
  REQUESTED: "Waiting for quote",
  QUOTED: "Quote sent",
  ACCEPTED: "Advance paid",
  DECLINED: "Declined by customer",
  IN_PROGRESS: "Painting in progress",
  READY: "Ready",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const CUSTOM_ACTION_LABELS: Partial<Record<CustomStatus, string>> = {
  IN_PROGRESS: "Start painting",
  READY: "Mark as ready",
  SHIPPED: "Mark as shipped",
  DELIVERED: "Mark as delivered",
};

/** Admin-driven work steps (after the customer has paid the advance). */
export const CUSTOM_WORK_FLOW: readonly CustomStatus[] = [
  "ACCEPTED",
  "IN_PROGRESS",
  "READY",
  "SHIPPED",
  "DELIVERED",
];

const NEEDS_FULL_PAYMENT: readonly CustomStatus[] = ["SHIPPED", "DELIVERED"];

export function nextCustomStatuses(current: CustomStatus, fullyPaid: boolean): CustomStatus[] {
  const index = CUSTOM_WORK_FLOW.indexOf(current);
  if (index === -1) return [];
  return CUSTOM_WORK_FLOW.slice(index + 1).filter(
    (status) => fullyPaid || !NEEDS_FULL_PAYMENT.includes(status),
  );
}

export function canMoveCustom(from: CustomStatus, to: CustomStatus, fullyPaid: boolean): boolean {
  return nextCustomStatuses(from, fullyPaid).includes(to);
}

export function canQuote(status: CustomStatus): boolean {
  return status === "REQUESTED" || status === "QUOTED";
}

export function isCustomCancellable(status: CustomStatus): boolean {
  return ["REQUESTED", "QUOTED", "ACCEPTED", "IN_PROGRESS", "READY"].includes(status);
}

/** Advance in paise for a quote (rounded to whole rupees, as customers see it). */
export function advanceAmount(quotedPrice: number, advancePercent: number): number {
  return Math.round((quotedPrice * advancePercent) / 100 / 100) * 100;
}
