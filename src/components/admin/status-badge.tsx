import { Badge } from "@/components/ui/badge";

// One colour per status, the same in lists and detail pages (06-admin-module.md). Order and
// custom-request statuses join in Phase 5.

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
};

export type StatusKey = keyof typeof STATUS;

export function StatusBadge({ status }: { status: StatusKey }) {
  const entry = STATUS[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}
