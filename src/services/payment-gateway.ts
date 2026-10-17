import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createRazorpayOrder } from "@/lib/razorpay";

// The boundary between checkout and the payment provider: "create a provider order for this
// amount". The Razorpay implementation is selected from the environment; with no keys the gateway
// reports itself as not configured, so checkout shows online payment as unavailable and never
// pretends a payment happened. Tests register a fake through `setPaymentGateway`.

export interface GatewayOrderRequest {
  /** Paise, computed on the server from the stored order. */
  amountPaise: number;
  /** Our order number, so the provider dashboard can be matched to an order. */
  receipt: string;
  notes?: Record<string, string>;
}

export interface GatewayOrder {
  /** Provider order id (stored as `Payment.razorpayOrderId`). */
  id: string;
  /** Public key the browser needs to open the payment sheet. */
  keyId: string;
}

export interface PaymentGateway {
  isConfigured(): boolean;
  createOrder(request: GatewayOrderRequest): Promise<GatewayOrder>;
}

const unconfiguredGateway: PaymentGateway = {
  isConfigured: () => false,
  createOrder: async () => {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Online payment is not set up yet. Please contact us on WhatsApp to order this painting.",
    );
  },
};

function razorpayGateway(keyId: string, keySecret: string): PaymentGateway {
  return {
    isConfigured: () => true,
    createOrder: async (request) => {
      const order = await createRazorpayOrder({ keyId, keySecret }, request);
      return { id: order.id, keyId };
    },
  };
}

let override: PaymentGateway | null = null;

export function getPaymentGateway(): PaymentGateway {
  if (override) return override;
  const env = getEnv();
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    return razorpayGateway(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET);
  }
  return unconfiguredGateway;
}

/** Tests register a fake gateway; pass null to go back to the environment's. */
export function setPaymentGateway(gateway: PaymentGateway | null): void {
  override = gateway;
}
