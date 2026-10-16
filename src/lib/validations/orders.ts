import { z } from "zod";
import { cursorQuerySchema } from "@/lib/pagination";
import { optionalText, requiredText } from "@/lib/validations/admin";

// Admin orders, custom requests and customers (06-admin-module.md, modules 2, 3, 9).

const ORDER_STATUSES = [
  "PENDING",
  "PLACED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
const ZONES = ["BIHAR", "REST_OF_INDIA", "INTERNATIONAL"] as const;
const CUSTOM_STATUSES = [
  "REQUESTED",
  "QUOTED",
  "ACCEPTED",
  "DECLINED",
  "IN_PROGRESS",
  "READY",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

export const adminOrderQuerySchema = cursorQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  payment: z.enum(PAYMENT_STATUSES).optional(),
  zone: z.enum(ZONES).optional(),
  /** IST calendar days, inclusive. */
  from: day,
  to: day,
});
export type AdminOrderQuery = z.output<typeof adminOrderQuerySchema>;

const courier = {
  courierName: optionalText(100),
  trackingNumber: optionalText(100),
};

export const orderStatusSchema = z.strictObject({
  /** The status the admin saw; a different one in the database means someone else changed it. */
  from: z.enum(ORDER_STATUSES),
  to: z.enum(ORDER_STATUSES),
  ...courier,
  note: optionalText(500),
});

export const orderCourierSchema = z.strictObject(courier);

export const orderCancelSchema = z.strictObject({
  from: z.enum(ORDER_STATUSES),
  reason: requiredText("the reason", 255, 3),
});

export const internalNoteSchema = z.strictObject({ note: requiredText("the note", 480, 2) });

export const markRefundedSchema = z.strictObject({ note: optionalText(400) });

export const adminCustomQuerySchema = cursorQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(CUSTOM_STATUSES).optional(),
});
export type AdminCustomQuery = z.output<typeof adminCustomQuerySchema>;

export const customQuoteSchema = z.strictObject({
  quotedPrice: z
    .number("Enter the price.")
    .int("Enter the price.")
    .min(100, "The price must be at least ₹1.")
    .max(100_000_000, "The price must be under ₹10,00,000."),
  advancePercent: z
    .number("Enter the advance percent.")
    .int("Use a whole number.")
    .min(0, "Use 0 to 100.")
    .max(100, "Use 0 to 100."),
  estimatedDays: z
    .number("Enter the days needed.")
    .int("Use a whole number of days.")
    .min(1, "At least 1 day.")
    .max(365, "At most 365 days."),
  message: optionalText(2000),
});

export const customStatusSchema = z.strictObject({
  from: z.enum(CUSTOM_STATUSES),
  to: z.enum(CUSTOM_STATUSES),
  ...courier,
  note: optionalText(500),
});

export const customCancelSchema = z.strictObject({
  from: z.enum(CUSTOM_STATUSES),
  reason: requiredText("the reason", 500, 3),
});

export const adminCustomerQuerySchema = cursorQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  role: z.enum(["CUSTOMER", "ADMIN"]).optional(),
});
export type AdminCustomerQuery = z.output<typeof adminCustomerQuerySchema>;

export const customerUpdateSchema = z
  .strictObject({
    isActive: z.boolean().optional(),
    role: z.enum(["CUSTOMER", "ADMIN"]).optional(),
  })
  .refine((value) => value.isActive !== undefined || value.role !== undefined, {
    message: "Nothing to change.",
  });
