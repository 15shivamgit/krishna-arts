"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { PaintingGrid } from "@/components/storefront/painting-card";
import { Button } from "@/components/ui/button";
import type { PageMeta } from "@/lib/api-response";
import type { PaintingCard } from "@/services/catalog";

/**
 * First 12 paintings come from the server; "Load more" fetches the next page from
 * /api/paintings with the same filters (cursor pagination, no page numbers).
 */
export function ShopResults({
  initial,
  meta,
  query,
  locale,
  labels,
}: {
  initial: PaintingCard[];
  meta: PageMeta;
  /** Current filters as a query string (no cursor). */
  query: string;
  locale: string;
  labels: { sold: string; loadMore: string; loading: string; loadError: string };
}) {
  const [items, setItems] = useState(initial);
  const [cursor, setCursor] = useState(meta.nextCursor);
  const [hasMore, setHasMore] = useState(meta.hasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function loadMore() {
    if (!cursor) return;
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams(query);
      params.set("cursor", cursor);
      params.set("locale", locale);
      const response = await fetch(`/api/paintings?${params.toString()}`);
      const body = (await response.json()) as {
        success: boolean;
        data?: PaintingCard[];
        meta?: PageMeta;
      };
      if (!body.success || !body.data) throw new Error("load failed");
      setItems((current) => [...current, ...body.data!]);
      setCursor(body.meta?.nextCursor ?? null);
      setHasMore(Boolean(body.meta?.hasMore));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <PaintingGrid paintings={items} soldLabel={labels.sold} priorityCount={2} />
      {error ? (
        <p role="alert" className="text-center text-sm text-destructive">
          {labels.loadError}
        </p>
      ) : null}
      {hasMore ? (
        <div className="flex justify-center">
          <Button variant="outline" size="lg" onClick={() => void loadMore()} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {loading ? labels.loading : labels.loadMore}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
