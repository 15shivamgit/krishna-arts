import { z } from "zod";

// Cart, checkout and payment request bodies (08-api.md). Ids are cuids; money is paise.

const id = z.string().trim().min(1).max(40);

export const cartAddSchema = z.strictObject({
  paintingId: id,
  quantity: z.number().int().min(1).max(20).default(1),
});

export const cartUpdateSchema = z.strictObject({
  quantity: z.number().int().min(1).max(20),
});

/** A coupon code as typed; the server normalises it (upper case, no spaces). */
const couponCode = z.string().trim().max(30).optional();

export const quoteSchema = z.strictObject({ addressId: id, couponCode });

export const placeOrderSchema = z.strictObject({
  addressId: id,
  /** The total the customer saw; a different server total means prices or shipping changed. */
  expectedTotal: z.number().int().min(0),
  /** One per checkout attempt; a double click or retry returns the same order. */
  idempotencyKey: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{16,64}$/),
  note: z.string().trim().max(500).optional(),
  couponCode,
});

export const verifyPaymentSchema = z.strictObject({
  razorpay_order_id: z.string().trim().min(1).max(60),
  razorpay_payment_id: z.string().trim().min(1).max(60),
  razorpay_signature: z.string().trim().min(1).max(200),
});

export const paymentFailedSchema = z.strictObject({
  razorpay_order_id: z.string().trim().min(1).max(60),
  razorpay_payment_id: z.string().trim().max(60).optional(),
  reason: z.string().trim().max(200).optional(),
});

export const orderNumberSchema = z.strictObject({
  orderNumber: z
    .string()
    .trim()
    .regex(/^KA-\d{4}-\d{6}$/),
});
