import { Badge } from "@/components/ui/badge";
import { CUSTOM_STATUS_LABELS, ORDER_STATUS_LABELS } from "@/lib/order-status";

// One colour per status, the same in lists and detail pages (06-admin-module.md).

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  available: { label: "Available", tone: "success" },
  sold: { label: "Sold", tone: "danger" },
  published: { label: "Published", tone: "success" },
  hidden: { label: "Hidden", tone: "info" },
  featured: { label: "Featured", tone: "warning" },
  active: { label: "Active", tone: "success" },
  inactive: { label: "Off", tone: "info" },
  scheduled: { label: "Scheduled", tone: "warning" },
  expired: { label: "Ended", tone: "info" },
  unread: { label: "New", tone: "warning" },
  read: { label: "Read", tone: "info" },
  admin: { label: "Admin", tone: "warning" },
  customer: { label: "Customer", tone: "neutral" },
  deactivated: { label: "Deactivated", tone: "danger" },
};

const ORDER_TONES: Record<keyof typeof ORDER_STATUS_LABELS, Tone> = {
  PENDING: "info",
  PLACED: "warning",
  PACKED: "neutral",
  SHIPPED: "neutral",
  DELIVERED: "success",
  CANCELLED: "danger",
};

const PAYMENT: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Not paid", tone: "info" },
  PAID: { label: "Paid", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};

const CUSTOM_TONES: Record<keyof typeof CUSTOM_STATUS_LABELS, Tone> = {
  REQUESTED: "warning",
  QUOTED: "info",
  ACCEPTED: "warning",
  DECLINED: "danger",
  IN_PROGRESS: "neutral",
  READY: "neutral",
  SHIPPED: "neutral",
  DELIVERED: "success",
  CANCELLED: "danger",
};

export type StatusKey = keyof typeof STATUS;

export function StatusBadge({ status }: { status: StatusKey }) {
  const entry = STATUS[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function OrderStatusBadge({ status }: { status: keyof typeof ORDER_STATUS_LABELS }) {
  return <Badge tone={ORDER_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

export function PaymentBadge({ status }: { status: string }) {
  const entry = PAYMENT[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function CustomStatusBadge({ status }: { status: keyof typeof CUSTOM_STATUS_LABELS }) {
  return <Badge tone={CUSTOM_TONES[status]}>{CUSTOM_STATUS_LABELS[status]}</Badge>;
}
