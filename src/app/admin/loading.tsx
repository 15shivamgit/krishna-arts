import { Skeleton } from "@/components/ui/skeleton";

/** Shown while an admin page loads (header block, then list rows, so nothing jumps). */
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-6 h-16 w-full max-w-md rounded-card" />
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-16 w-full rounded-card" />
        ))}
      </div>
    </div>
  );
}
