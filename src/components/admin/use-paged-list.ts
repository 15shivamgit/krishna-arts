"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

interface Envelope<T> {
  success: boolean;
  data?: T[];
  meta?: { nextCursor: string | null; hasMore: boolean };
  error?: { message: string };
}

export interface PagedList<T> {
  rows: T[];
  setRows: Dispatch<SetStateAction<T[]>>;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  reload: () => void;
}

/**
 * Cursor-paginated list loader for admin tables. Refetches from the first page whenever `params`
 * change and ignores responses from superseded requests.
 */
export function usePagedList<T>(
  path: string,
  params: Record<string, string | undefined>,
): PagedList<T> {
  const [rows, setRows] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const requestId = useRef(0);

  const queryString = JSON.stringify(params);

  const fetchPage = useCallback(
    async (after: string | null) => {
      const id = ++requestId.current;
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(JSON.parse(queryString) as typeof params)) {
        if (value) search.set(key, value);
      }
      if (after) search.set("cursor", after);
      try {
        const response = await fetch(`${path}?${search.toString()}`, {
          credentials: "same-origin",
        });
        const body = (await response.json()) as Envelope<T>;
        if (id !== requestId.current) return;
        if (!body.success || !body.data) {
          setError(body.error?.message ?? "Could not load the list.");
          return;
        }
        setError(null);
        setRows((current) => (after ? [...current, ...(body.data ?? [])] : (body.data ?? [])));
        setCursor(body.meta?.nextCursor ?? null);
        setHasMore(Boolean(body.meta?.hasMore));
      } catch {
        if (id === requestId.current) setError("Could not reach the server. Please try again.");
      }
    },
    [path, queryString],
  );

  useEffect(() => {
    setLoading(true);
    void fetchPage(null).finally(() => setLoading(false));
  }, [fetchPage, version]);

  const loadMore = useCallback(() => {
    if (!cursor) return;
    setLoadingMore(true);
    void fetchPage(cursor).finally(() => setLoadingMore(false));
  }, [cursor, fetchPage]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  return { rows, setRows, loading, loadingMore, error, hasMore, loadMore, reload };
}
