"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BLOG_TYPE_LABELS } from "@/components/admin/blog-form";
import { DataTable, type Column } from "@/components/admin/data-table";
import { adminErrorMessage, LIVE_MESSAGE } from "@/components/admin/form-utils";
import { Toggle } from "@/components/admin/toggle";
import { useDebounced } from "@/components/admin/use-debounced";
import { usePagedList } from "@/components/admin/use-paged-list";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import type { BlogType } from "@/lib/validations/blog";
import type { AdminBlogRow } from "@/services/blog";

const FILTER_KEYS = ["search", "type", "published"] as const;
type Filters = Record<(typeof FILTER_KEYS)[number], string>;

function shortDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function BlogList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const [filters, setFilters] = useState<Filters>(
    () =>
      Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""])) as Filters,
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const search = useDebounced(filters.search);
  const query = { ...filters, search };

  const queryString = new URLSearchParams(
    Object.entries(query).filter(([, value]) => value) as [string, string][],
  ).toString();
  useEffect(() => {
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }, [queryString, pathname, router]);

  const list = usePagedList<AdminBlogRow>("/api/admin/blog", query);
  const filtered = Object.values(filters).some(Boolean);

  function set(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  async function toggle(row: AdminBlogRow, field: "isPublished" | "isFeatured", next: boolean) {
    setBusyId(row.id);
    const result = await apiRequest<{ isPublished: boolean; isFeatured: boolean }>(
      `/api/admin/blog/${row.id}`,
      "PATCH",
      { [field]: next },
    );
    setBusyId(null);
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    list.setRows((rows) =>
      rows.map((item) => (item.id === row.id ? { ...item, ...result.data } : item)),
    );
    toast.success(LIVE_MESSAGE, { label: "View", href: `/blog/${row.slug}` });
  }

  const title = (row: AdminBlogRow) => (
    <Link
      href={`/admin/blog/${row.id}`}
      className="flex min-w-0 items-center gap-3 hover:underline"
    >
      {row.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of any host
        <img
          src={row.coverUrl}
          alt=""
          className="size-12 shrink-0 rounded-media border border-border object-cover"
          loading="lazy"
        />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-media border border-dashed border-warning text-[10px] text-warning">
          No photo
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate font-medium">{row.titleEn}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {BLOG_TYPE_LABELS[row.type]} · {shortDate(row.publishedAt)}
        </span>
      </span>
    </Link>
  );

  const toggles = (row: AdminBlogRow, field: "isPublished" | "isFeatured") => (
    <Toggle
      checked={row[field]}
      label={`${field === "isPublished" ? "Published" : "Featured"}: ${row.titleEn}`}
      disabled={busyId === row.id}
      onChange={(next) => void toggle(row, field, next)}
    />
  );

  const columns: Column<AdminBlogRow>[] = [
    { key: "title", header: "Post", cell: title, className: "max-w-md" },
    { key: "published", header: "Published", cell: (row) => toggles(row, "isPublished") },
    {
      key: "featured",
      header: "Featured",
      showFrom: "md",
      cell: (row) => toggles(row, "isFeatured"),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={filters.search}
            onChange={(event) => set("search", event.target.value)}
            placeholder="Search title or slug"
            aria-label="Search posts"
            className="pl-9"
            type="search"
          />
        </div>
        <Select
          value={filters.type}
          onChange={(event) => set("type", event.target.value)}
          aria-label="Type"
        >
          <option value="">All types</option>
          {(Object.keys(BLOG_TYPE_LABELS) as BlogType[]).map((type) => (
            <option key={type} value={type}>
              {BLOG_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>
        <Select
          value={filters.published}
          onChange={(event) => set("published", event.target.value)}
          aria-label="Published"
        >
          <option value="">Published and hidden</option>
          <option value="true">Published</option>
          <option value="false">Hidden</option>
        </Select>
      </div>

      <DataTable
        caption="Blog posts"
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
          filtered
            ? { title: "No posts match these filters.", description: "Clear a filter to see more." }
            : {
                title: "No blog posts yet.",
                description: "Share mela photos, videos and newspaper features.",
                action: (
                  <Link href="/admin/blog/new" className={buttonVariants()}>
                    <Plus className="size-4" aria-hidden />
                    Add post
                  </Link>
                ),
              }
        }
        card={(row) => (
          <div className="space-y-2">
            {title(row)}
            <div className="flex flex-wrap items-center gap-x-6">
              <label className="flex items-center gap-2 text-sm">
                {toggles(row, "isPublished")}
                Published
              </label>
              <label className="flex items-center gap-2 text-sm">
                {toggles(row, "isFeatured")}
                Featured
              </label>
            </div>
          </div>
        )}
      />
    </div>
  );
}
