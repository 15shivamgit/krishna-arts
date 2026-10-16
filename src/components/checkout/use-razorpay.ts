"use client";

import { useCallback } from "react";
import { apiRequest } from "@/lib/client-api";

// Razorpay Checkout in the browser (from Kratavo). The script loads only when a payment starts,
// never on other pages. The browser's word is never trusted: the success callback is forwarded to
// /api/payments/razorpay/verify, and only that server check (or the webhook) marks anything paid.

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailure {
  error?: { description?: string; metadata?: { order_id?: string; payment_id?: string } };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (response: RazorpayFailure) => void) => void;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: "INR";
  order_id: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  theme?: { color: string };
  handler: (response: RazorpaySuccess) => void;
  modal: { ondismiss: () => void; confirm_close: boolean };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("script"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export interface PayRequest {
  razorpayOrderId: string;
  amount: number;
  key: string;
  orderNumber: string;
  siteName: string;
  /** Shown in the payment sheet; "Order <number>" by default. */
  description?: string;
  prefill: { name: string; email: string; phone: string };
}

export type PayResult =
  | { status: "paid"; orderNumber: string }
  | { status: "dismissed" }
  | { status: "failed"; message: string | null }
  | { status: "script-error" }
  /** Paid, but our confirmation call did not finish: the webhook completes the order. */
  | { status: "unverified"; orderNumber: string };

export function useRazorpay() {
  const pay = useCallback(async (request: PayRequest): Promise<PayResult> => {
    try {
      await loadScript();
    } catch {
      return { status: "script-error" };
    }
    const Razorpay = window.Razorpay;
    if (!Razorpay) return { status: "script-error" };

    return new Promise<PayResult>((resolve) => {
      let settled = false;
      const finish = (result: PayResult) => {
        if (!settled) {
          settled = true;
          resolve(result);
        }
      };

      const instance = new Razorpay({
        key: request.key,
        amount: request.amount,
        currency: "INR",
        order_id: request.razorpayOrderId,
        name: request.siteName,
        description: request.description ?? `Order ${request.orderNumber}`,
        prefill: {
          name: request.prefill.name,
          email: request.prefill.email,
          contact: request.prefill.phone,
        },
        theme: { color: "#8f6808" },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            // Informational: the order stays unpaid and can be paid again for 30 minutes.
            void apiRequest("/api/payments/razorpay/failed", "POST", {
              razorpay_order_id: request.razorpayOrderId,
              reason: "Payment window closed",
            });
            finish({ status: "dismissed" });
          },
        },
        handler: (response) => {
          void (async () => {
            const verified = await apiRequest<{ orderNumber: string }>(
              "/api/payments/razorpay/verify",
              "POST",
              response,
            );
            finish(
              verified.ok
                ? { status: "paid", orderNumber: verified.data.orderNumber }
                : { status: "unverified", orderNumber: request.orderNumber },
            );
          })();
        },
      });

      instance.on("payment.failed", (response) => {
        void apiRequest("/api/payments/razorpay/failed", "POST", {
          razorpay_order_id: request.razorpayOrderId,
          razorpay_payment_id: response.error?.metadata?.payment_id,
          reason: (response.error?.description ?? "Payment failed").slice(0, 200),
        });
        finish({ status: "failed", message: response.error?.description ?? null });
      });

      instance.open();
    });
  }, []);

  return { pay };
}
