import { formatINR } from "@/lib/money";
import { build, firstName, type TemplateContext } from "./templates";

// Customer emails for order and custom-request updates (05-integrations.md, Email). English with
// the brand name; amounts in rupees; a button back to the customer's account.

export function orderStatusEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    name: string;
    orderNumber: string;
    status: "PACKED" | "SHIPPED" | "DELIVERED";
    courierName?: string | null;
    trackingNumber?: string | null;
    accountUrl: string;
  },
) {
  const hi = `Namaste ${firstName(input.name)},`;
  const content = {
    PACKED: {
      subject: `Your order ${input.orderNumber} is packed`,
      heading: "Your painting is packed",
      paragraphs: [
        `${hi} your order ${input.orderNumber} has been carefully packed and will be handed to the courier soon.`,
      ],
    },
    SHIPPED: {
      subject: `Your order ${input.orderNumber} is on its way`,
      heading: "Your painting is on its way",
      paragraphs: [
        `${hi} your order ${input.orderNumber} has been shipped.`,
        input.courierName || input.trackingNumber
          ? `Courier: ${input.courierName ?? "-"}. Tracking number: ${input.trackingNumber ?? "-"}.`
          : "",
      ].filter(Boolean),
    },
    DELIVERED: {
      subject: `Your order ${input.orderNumber} was delivered`,
      heading: "Delivered. We hope you love it!",
      paragraphs: [
        `${hi} your order ${input.orderNumber} has been delivered. The certificate of authenticity for your painting is ready in your account.`,
        "If anything arrived damaged, please tell us within 48 hours with unboxing photos.",
      ],
    },
  }[input.status];

  return build(input.to, content.subject, {
    siteName: ctx.siteName,
    heading: content.heading,
    paragraphs: content.paragraphs,
    action: { label: "See your order", url: input.accountUrl },
  });
}

export function orderCancelledEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    name: string;
    orderNumber: string;
    reason: string;
    paid: boolean;
    accountUrl: string;
  },
) {
  return build(input.to, `Your order ${input.orderNumber} was cancelled`, {
    siteName: ctx.siteName,
    heading: "Your order was cancelled",
    paragraphs: [
      `Namaste ${firstName(input.name)}, your order ${input.orderNumber} has been cancelled.`,
      `Reason: ${input.reason}`,
      input.paid
        ? "Your payment will be refunded to the original payment method within 7 working days."
        : "",
    ].filter(Boolean),
    action: { label: "See your orders", url: input.accountUrl },
  });
}

export function quoteEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    name: string;
    requestNumber: string;
    quotedPrice: number;
    advance: number;
    estimatedDays: number;
    message: string | null;
    updated: boolean;
    accountUrl: string;
  },
) {
  return build(
    input.to,
    `${input.updated ? "Updated quote" : "Your quote"} for custom painting ${input.requestNumber}`,
    {
      siteName: ctx.siteName,
      heading: input.updated ? "We updated your quote" : "Your custom painting quote is ready",
      paragraphs: [
        `Namaste ${firstName(input.name)}, thank you for your request ${input.requestNumber}.`,
        `Price: ${formatINR(input.quotedPrice)}. Advance to start: ${formatINR(input.advance)}. Time needed: about ${input.estimatedDays} days after the advance.`,
        input.message ?? "",
        "Open your account to accept the quote and pay the advance, or to decline it.",
      ].filter(Boolean),
      action: { label: "See the quote", url: input.accountUrl },
    },
  );
}

export function customStatusEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    name: string;
    requestNumber: string;
    status: "IN_PROGRESS" | "READY" | "SHIPPED" | "DELIVERED" | "CANCELLED";
    balanceDue: number;
    courierName?: string | null;
    trackingNumber?: string | null;
    reason?: string | null;
    paid?: boolean;
    accountUrl: string;
  },
) {
  const hi = `Namaste ${firstName(input.name)},`;
  const content = {
    IN_PROGRESS: {
      subject: `We started your painting ${input.requestNumber}`,
      heading: "We have started your painting",
      paragraphs: [`${hi} work on your custom painting ${input.requestNumber} has started.`],
    },
    READY: {
      subject: `Your painting ${input.requestNumber} is ready`,
      heading: "Your painting is ready",
      paragraphs: [
        `${hi} your custom painting ${input.requestNumber} is finished.`,
        input.balanceDue > 0
          ? `Please pay the balance of ${formatINR(input.balanceDue)} from your account so we can ship it.`
          : "We will ship it soon.",
      ],
    },
    SHIPPED: {
      subject: `Your painting ${input.requestNumber} is on its way`,
      heading: "Your painting is on its way",
      paragraphs: [
        `${hi} your custom painting ${input.requestNumber} has been shipped.`,
        `Courier: ${input.courierName ?? "-"}. Tracking number: ${input.trackingNumber ?? "-"}.`,
      ],
    },
    DELIVERED: {
      subject: `Your painting ${input.requestNumber} was delivered`,
      heading: "Delivered. We hope you love it!",
      paragraphs: [`${hi} your custom painting ${input.requestNumber} has been delivered.`],
    },
    CANCELLED: {
      subject: `Custom painting ${input.requestNumber} was cancelled`,
      heading: "Your custom request was cancelled",
      paragraphs: [
        `${hi} your custom painting request ${input.requestNumber} has been cancelled.`,
        input.reason ? `Reason: ${input.reason}` : "",
        input.paid
          ? "Any amount you paid will be refunded to the original payment method within 7 working days."
          : "",
      ].filter(Boolean),
    },
  }[input.status];

  return build(input.to, content.subject, {
    siteName: ctx.siteName,
    heading: content.heading,
    paragraphs: content.paragraphs,
    action: { label: "See your request", url: input.accountUrl },
  });
}

export interface OrderEmailLine {
  title: string;
  quantity: number;
  unitPrice: number;
}

export function orderConfirmationEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    name: string;
    orderNumber: string;
    lines: OrderEmailLine[];
    shipping: number;
    /** Coupon discount (0 without one) and its code. */
    discount?: number;
    couponCode?: string | null;
    total: number;
    address: string;
    accountUrl: string;
  },
) {
  const coupon =
    input.discount && input.discount > 0
      ? ` Coupon ${input.couponCode ?? ""}: -${formatINR(input.discount)}.`.replace(
          "Coupon :",
          "Coupon:",
        )
      : "";
  return build(input.to, `Order ${input.orderNumber} confirmed - thank you!`, {
    siteName: ctx.siteName,
    heading: "Thank you, your order is confirmed",
    paragraphs: [
      `Namaste ${firstName(input.name)}, we have received your payment for order ${input.orderNumber}.`,
      ...input.lines.map(
        (line) => `${line.quantity} × ${line.title}: ${formatINR(line.unitPrice * line.quantity)}`,
      ),
      `Shipping: ${formatINR(input.shipping)}.${coupon} Total paid: ${formatINR(input.total)}.`,
      `Delivering to: ${input.address}`,
      "We will pack your painting with care and email you the courier tracking number once it ships.",
    ],
    action: { label: "See your order", url: input.accountUrl },
  });
}

export function newOrderAlertEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    orderNumber: string;
    customer: string;
    total: number;
    lines: OrderEmailLine[];
    adminUrl: string;
  },
) {
  return build(input.to, `New order ${input.orderNumber} (${formatINR(input.total)})`, {
    siteName: ctx.siteName,
    heading: "New paid order",
    paragraphs: [
      `${input.customer} paid ${formatINR(input.total)} for order ${input.orderNumber}.`,
      ...input.lines.map((line) => `${line.quantity} × ${line.title}`),
      "Pack it and mark it as packed in the admin panel.",
    ],
    action: { label: "Open the order", url: input.adminUrl },
  });
}

export function customRequestAlertEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    requestNumber: string;
    customer: string;
    description: string;
    budget: string | null;
    neededBy: string | null;
    images: number;
    adminUrl: string;
  },
) {
  return build(input.to, `New custom painting request ${input.requestNumber}`, {
    siteName: ctx.siteName,
    heading: "New custom painting request",
    paragraphs: [
      `${input.customer} asked for a custom painting (${input.requestNumber}).`,
      input.description.length > 400 ? `${input.description.slice(0, 400)}…` : input.description,
      input.budget ? `Budget: ${input.budget}.` : "",
      input.neededBy ? `Needed by: ${input.neededBy}.` : "",
      input.images > 0 ? `Reference photos: ${input.images}.` : "",
      "Send a quote from the admin panel.",
    ].filter(Boolean),
    action: { label: "Open the request", url: input.adminUrl },
  });
}

export function customPaymentEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    name: string;
    requestNumber: string;
    amount: number;
    paid: number;
    price: number;
    started: boolean;
    estimatedDays: number | null;
    accountUrl: string;
  },
) {
  const balance = Math.max(input.price - input.paid, 0);
  return build(input.to, `Payment received for custom painting ${input.requestNumber}`, {
    siteName: ctx.siteName,
    heading: "Thank you, we received your payment",
    paragraphs: [
      `Namaste ${firstName(input.name)}, we received ${formatINR(input.amount)} for your custom painting ${input.requestNumber}.`,
      `Paid so far: ${formatINR(input.paid)} of ${formatINR(input.price)}.`,
      input.started
        ? `We will start painting now${input.estimatedDays ? ` (about ${input.estimatedDays} days)` : ""}.`
        : "",
      balance > 0
        ? `The balance of ${formatINR(balance)} is paid when the painting is ready. We will email you.`
        : "Your painting is fully paid. We will email you the tracking number once it ships.",
    ].filter(Boolean),
    action: { label: "See your request", url: input.accountUrl },
  });
}

export function customPaymentAlertEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    requestNumber: string;
    customer: string;
    amount: number;
    paid: number;
    price: number;
    note: string;
    adminUrl: string;
  },
) {
  return build(
    input.to,
    `${input.customer} paid ${formatINR(input.amount)} for ${input.requestNumber}`,
    {
      siteName: ctx.siteName,
      heading: "Custom painting payment received",
      paragraphs: [
        `${input.customer} paid ${formatINR(input.amount)} for custom painting ${input.requestNumber}.`,
        `Paid so far: ${formatINR(input.paid)} of ${formatINR(input.price)}.`,
        input.note,
      ].filter(Boolean),
      action: { label: "Open the request", url: input.adminUrl },
    },
  );
}

export function customDeclinedAlertEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    requestNumber: string;
    customer: string;
    reason: string | null;
    adminUrl: string;
  },
) {
  return build(input.to, `Quote declined for ${input.requestNumber}`, {
    siteName: ctx.siteName,
    heading: "A customer declined the quote",
    paragraphs: [
      `${input.customer} declined the quote for custom painting ${input.requestNumber}.`,
      input.reason ? `Reason given: ${input.reason}` : "No reason was given.",
    ],
    action: { label: "Open the request", url: input.adminUrl },
  });
}

export function reviewAlertEmail(
  ctx: TemplateContext,
  input: {
    to: string;
    customer: string;
    painting: string;
    rating: number;
    body: string;
    hasPhoto: boolean;
    edited: boolean;
    adminUrl: string;
  },
) {
  return build(input.to, `New ${input.rating}★ review: ${input.painting}`, {
    siteName: ctx.siteName,
    heading: input.edited ? "A buyer changed their review" : "New painting review",
    paragraphs: [
      `${input.customer} gave ${input.painting} ${input.rating} out of 5 stars.`,
      input.body.length > 400 ? `${input.body.slice(0, 400)}…` : input.body,
      input.hasPhoto ? "A photo is attached." : "",
      "It shows on the website only after you approve it.",
    ].filter(Boolean),
    action: { label: "Open reviews", url: input.adminUrl },
  });
}
