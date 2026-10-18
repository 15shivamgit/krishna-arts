import type { Prisma } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";

// Contact form inbox (06-admin-module.md, module 10): unread first, newest first.

export interface AdminMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export async function listMessages(query: {
  filter: "all" | "unread";
  cursor?: string | undefined;
  limit: number;
}): Promise<Page<AdminMessage>> {
  const where: Prisma.ContactMessageWhereInput = query.filter === "unread" ? { isRead: false } : {};
  const rows = await getPrisma().contactMessage.findMany({
    where,
    orderBy: [{ isRead: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    ...pageArgs(query),
  });
  const page = toPage(rows, query.limit);
  return {
    items: page.items.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    meta: page.meta,
  };
}

export async function setMessageRead(id: string, isRead: boolean): Promise<void> {
  const updated = await getPrisma().contactMessage.updateMany({ where: { id }, data: { isRead } });
  if (updated.count === 0) throw new AppError("NOT_FOUND", "This message was already deleted.");
}

export async function deleteMessage(id: string): Promise<void> {
  const deleted = await getPrisma().contactMessage.deleteMany({ where: { id } });
  if (deleted.count === 0) throw new AppError("NOT_FOUND", "This message was already deleted.");
}

/** Sidebar badges (06-admin-module.md, Layout). */
export async function getAdminBadges(): Promise<{
  ordersToPack: number;
  newCustomRequests: number;
  unreadMessages: number;
  pendingReviews: number;
}> {
  const prisma = getPrisma();
  const [ordersToPack, newCustomRequests, unreadMessages, pendingReviews] = await Promise.all([
    prisma.order.count({ where: { status: "PLACED" } }),
    prisma.customRequest.count({ where: { status: "REQUESTED" } }),
    prisma.contactMessage.count({ where: { isRead: false } }),
    prisma.review.count({ where: { status: "PENDING" } }),
  ]);
  return { ordersToPack, newCustomRequests, unreadMessages, pendingReviews };
}
