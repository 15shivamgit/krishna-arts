"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useDebounced } from "@/components/admin/use-debounced";

/**
 * List filters kept in the URL (06-admin-module.md, Filters bar), so a refresh or a shared link
 * shows the same list. The `search` key is debounced; the returned `query` is what to fetch.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(
    () =>
      Object.fromEntries(keys.map((key) => [key, searchParams.get(key) ?? ""])) as Record<
        K,
        string
      >,
  );
  const search = useDebounced((filters as Record<string, string>).search ?? "");
  const query = { ...filters, ...("search" in filters ? { search } : {}) } as Record<K, string>;

  const queryString = new URLSearchParams(
    Object.entries(query).filter(([, value]) => value) as [string, string][],
  ).toString();
  useEffect(() => {
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }, [queryString, pathname, router]);

  function set(key: K, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  const active = Object.values(filters).some(Boolean);
  return { filters, query, set, active };
}
