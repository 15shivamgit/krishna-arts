"use client";

import { Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { DataTable, type Column } from "@/components/admin/data-table";
import { ExportMenu } from "@/components/admin/export-menu";
import { adminErrorMessage } from "@/components/admin/form-utils";
import { useDebounced } from "@/components/admin/use-debounced";
import { usePagedList } from "@/components/admin/use-paged-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import type { SubscriberRow } from "@/services/newsletter";

// Admin > Subscribers: emails from the footer form. Download the list (CSV / Excel / PDF) to send
// updates from your email tool; remove anyone who asks.
export function SubscribersList() {
  const toast = useToast();
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText);
  const query = { search };
  const list = usePagedList<SubscriberRow>("/api/admin/subscribers", query);
  const [removing, setRemoving] = useState<SubscriberRow | null>(null);

  async function remove() {
    if (!removing) return;
    const result = await apiRequest(`/api/admin/subscribers/${removing.id}`, "DELETE");
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    list.setRows((rows) => rows.filter((row) => row.id !== removing.id));
    toast.success(`${removing.email} removed.`);
    setRemoving(null);
  }

  const joined = (row: SubscriberRow) =>
    new Date(row.createdAt).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  const removeButton = (row: SubscriberRow) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="text-destructive"
      aria-label={`Remove ${row.email}`}
      onClick={() => setRemoving(row)}
    >
      <Trash2 className="size-4" aria-hidden />
    </Button>
  );

  const columns: Column<SubscriberRow>[] = [
    {
      key: "email",
      header: "Email",
      cell: (row) => <span className="break-all">{row.email}</span>,
    },
    {
      key: "language",
      header: "Language",
      showFrom: "md",
      cell: (row) => (row.locale === "hi" ? "Hindi" : "English"),
    },
    { key: "joined", header: "Joined", cell: joined, className: "text-sm text-muted-foreground" },
    { key: "remove", header: "", cell: removeButton, align: "right" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search email"
            aria-label="Search subscribers"
            className="pl-9"
            type="search"
          />
        </div>
        <ExportMenu resource="subscribers" filters={query} />
      </div>
      <DataTable
        caption="Newsletter subscribers"
        columns={columns}
        rows={list.rows}
        rowKey={(row) => row.id}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        hasMore={list.hasMore}
        loadingMore={list.loadingMore}
        onLoadMore={list.loadMore}
        empty={
          searchText
            ? { title: "No subscriber matches this search." }
            : {
                title: "No subscribers yet.",
                description: "Visitors join from the box in the website footer.",
              }
        }
        card={(row) => (
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block break-all font-medium">{row.email}</span>
              <span className="text-xs text-muted-foreground">
                {joined(row)} · {row.locale === "hi" ? "Hindi" : "English"}
              </span>
            </span>
            {removeButton(row)}
          </div>
        )}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove this subscriber?"
        description={`${removing?.email ?? ""} will be deleted from the list.`}
        confirmLabel="Remove"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
