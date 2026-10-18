"use client";

import { Check, EyeOff, Loader2, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { adminErrorMessage } from "@/components/admin/form-utils";
import { usePagedList } from "@/components/admin/use-paged-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { ReviewStatus } from "@/lib/validations/review";
import type { AdminReview } from "@/services/reviews";

// Admin > Reviews (owner request 2026-10-18): buyers' reviews wait under "To approve"; Approve
// shows one on the painting page and the home page, Hide takes it off again.

const TABS: { value: ReviewStatus; label: string; empty: string }[] = [
  { value: "PENDING", label: "To approve", empty: "No reviews waiting. New ones appear here." },
  { value: "APPROVED", label: "On the website", empty: "No approved reviews yet." },
  { value: "REJECTED", label: "Hidden", empty: "No hidden reviews." },
];

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-brand" title={`${rating} of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={cn("size-4", index < rating ? "fill-current" : "text-border")}
          strokeWidth={1.5}
          aria-hidden
        />
      ))}
      <span className="sr-only">{rating} of 5 stars</span>
    </span>
  );
}

export function ReviewsManager() {
  const router = useRouter();
  const toast = useToast();
  const [status, setStatus] = useState<ReviewStatus>("PENDING");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminReview | null>(null);
  const list = usePagedList<AdminReview>("/api/admin/reviews", { status });
  const tab = TABS.find((item) => item.value === status)!;

  async function decide(review: AdminReview, next: "APPROVED" | "REJECTED") {
    setBusyId(review.id);
    const result = await apiRequest(`/api/admin/reviews/${review.id}`, "PATCH", { status: next });
    setBusyId(null);
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    list.setRows((rows) => rows.filter((row) => row.id !== review.id));
    toast.success(next === "APPROVED" ? "Review is now on the website." : "Review hidden.");
    router.refresh();
  }

  async function remove() {
    if (!deleting) return;
    const result = await apiRequest(`/api/admin/reviews/${deleting.id}`, "DELETE");
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    list.setRows((rows) => rows.filter((row) => row.id !== deleting.id));
    toast.success("Review deleted.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Show"
        className="inline-flex flex-wrap rounded-btn border border-border p-1"
      >
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={status === item.value}
            onClick={() => setStatus(item.value)}
            className={cn(
              "min-h-9 rounded-btn px-4 text-sm font-medium",
              status === item.value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {list.loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-36 w-full rounded-card" />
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
          <Star className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="font-medium">{tab.empty}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Buyers can review a painting from their order page once it is delivered.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.rows.map((review) => (
            <li
              key={review.id}
              className={cn(
                "space-y-3 rounded-card border bg-surface p-4",
                review.status === "PENDING" ? "border-highlight" : "border-border",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <Stars rating={review.rating} />
                  <p className="font-medium">
                    <a
                      href={`/shop/${review.painting.slug}`}
                      target="_blank"
                      rel="noopener"
                      className="text-primary underline-offset-2 hover:underline"
                    >
                      {review.painting.title}
                    </a>
                  </p>
                  <p className="break-all text-sm text-muted-foreground">
                    {review.customer.name} · {review.customer.email} · Order {review.orderNumber}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Shown on the website as “{review.displayName}
                    {review.city ? `, ${review.city}` : ""}”
                  </p>
                </div>
                <time dateTime={review.updatedAt} className="text-xs text-muted-foreground">
                  {new Date(review.updatedAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </div>
              <p className="whitespace-pre-line break-words text-sm">{review.body}</p>
              {review.photoUrl ? (
                <a
                  href={review.photoUrl}
                  target="_blank"
                  rel="noopener"
                  className="block w-fit overflow-hidden rounded-media border border-border"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail */}
                  <img
                    src={review.photoUrl.replace(
                      "/image/upload/",
                      "/image/upload/c_fill,w_240,h_180,q_auto,f_auto/",
                    )}
                    alt="Photo sent with the review (opens full size)"
                    width={120}
                    height={90}
                    className="h-[90px] w-[120px] object-cover"
                  />
                </a>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {review.status !== "APPROVED" ? (
                  <Button
                    size="sm"
                    disabled={busyId === review.id}
                    onClick={() => void decide(review, "APPROVED")}
                  >
                    {busyId === review.id ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Check className="size-4" aria-hidden />
                    )}
                    Approve
                  </Button>
                ) : null}
                {review.status !== "REJECTED" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === review.id}
                    onClick={() => void decide(review, "REJECTED")}
                  >
                    <EyeOff className="size-4" aria-hidden />
                    {review.status === "APPROVED" ? "Hide from website" : "Don’t show"}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setDeleting(review)}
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
        title="Delete this review?"
        description={
          deleting
            ? `${deleting.customer.name}'s review is removed for good. They can write a new one.`
            : ""
        }
        confirmLabel="Delete review"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
