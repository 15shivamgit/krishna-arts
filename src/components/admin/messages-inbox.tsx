"use client";

import { Inbox, Loader2, Mail, MailOpen, MessageCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { adminErrorMessage } from "@/components/admin/form-utils";
import { StatusBadge } from "@/components/admin/status-badge";
import { usePagedList } from "@/components/admin/use-paged-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { AdminMessage } from "@/services/messages";

function whatsappLink(phone: string, name: string): string {
  const text = `Namaste ${name}, thank you for writing to Krishna Arts.`;
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

function mailLink(message: AdminMessage): string {
  const subject = "Re: your message to Krishna Arts";
  const quoted = message.message
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  const body = `Namaste ${message.name},\n\n\n\n${quoted}`;
  return `mailto:${message.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function MessagesInbox() {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminMessage | null>(null);
  const list = usePagedList<AdminMessage>("/api/admin/messages", { filter });

  async function setRead(message: AdminMessage, isRead: boolean) {
    setBusyId(message.id);
    const result = await apiRequest(`/api/admin/messages/${message.id}`, "PATCH", { isRead });
    setBusyId(null);
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    list.setRows((rows) =>
      filter === "unread" && isRead
        ? rows.filter((row) => row.id !== message.id)
        : rows.map((row) => (row.id === message.id ? { ...row, isRead } : row)),
    );
    router.refresh();
  }

  async function remove() {
    if (!deleting) return;
    const result = await apiRequest(`/api/admin/messages/${deleting.id}`, "DELETE");
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    list.setRows((rows) => rows.filter((row) => row.id !== deleting.id));
    toast.success("Message deleted.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Show"
        className="inline-flex rounded-btn border border-border p-1"
      >
        {(["all", "unread"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "min-h-9 rounded-btn px-4 text-sm font-medium",
              filter === value ? "bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {value === "all" ? "All" : "Unread"}
          </button>
        ))}
      </div>

      {list.loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-32 w-full rounded-card" />
          ))}
        </div>
      ) : list.error ? (
        <div role="alert" className="rounded-card border border-destructive p-6 text-center">
          <p className="text-sm text-destructive">{list.error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={list.reload}>
            Try again
          </Button>
        </div>
      ) : list.rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border bg-surface p-10 text-center">
          <Inbox className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="font-medium">
            {filter === "unread" ? "No unread messages." : "No messages yet."}
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Messages sent from the Contact page appear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.rows.map((message) => (
            <li
              key={message.id}
              className={cn(
                "space-y-3 rounded-card border bg-surface p-4",
                message.isRead ? "border-border" : "border-highlight",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {message.name} {!message.isRead ? <StatusBadge status="unread" /> : null}
                  </p>
                  <p className="break-all text-sm text-muted-foreground">
                    {message.email}
                    {message.phone ? ` · ${message.phone}` : ""}
                  </p>
                </div>
                <time dateTime={message.createdAt} className="text-xs text-muted-foreground">
                  {new Date(message.createdAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </div>
              <p className="whitespace-pre-line break-words text-sm">{message.message}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <a href={mailLink(message)}>
                    <Mail className="size-4" aria-hidden />
                    Reply by email
                  </a>
                </Button>
                {message.phone ? (
                  <Button asChild size="sm" variant="outline">
                    <a
                      href={whatsappLink(message.phone, message.name)}
                      target="_blank"
                      rel="noopener"
                    >
                      <MessageCircle className="size-4" aria-hidden />
                      WhatsApp
                    </a>
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busyId === message.id}
                  onClick={() => void setRead(message, !message.isRead)}
                >
                  {busyId === message.id ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : message.isRead ? (
                    <Mail className="size-4" aria-hidden />
                  ) : (
                    <MailOpen className="size-4" aria-hidden />
                  )}
                  {message.isRead ? "Mark unread" : "Mark read"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setDeleting(message)}
                >
                  <Trash2 className="size-4" aria-hidden />
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {list.hasMore ? (
        <div className="flex justify-center">
          <Button variant="outline" onClick={list.loadMore} disabled={list.loadingMore}>
            {list.loadingMore ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Load more
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this message?"
        description={deleting ? `The message from ${deleting.name} is removed for good.` : ""}
        confirmLabel="Delete message"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
