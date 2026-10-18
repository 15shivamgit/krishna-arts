"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DataTable, type Column } from "@/components/admin/data-table";
import { ExportMenu } from "@/components/admin/export-menu";
import { adminErrorMessage, LIVE_MESSAGE } from "@/components/admin/form-utils";
import { StatusBadge } from "@/components/admin/status-badge";
import { Toggle } from "@/components/admin/toggle";
import { useDebounced } from "@/components/admin/use-debounced";
import { usePagedList } from "@/components/admin/use-paged-list";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import { formatINR } from "@/lib/money";
import type { AdminPaintingRow } from "@/services/paintings";

interface CategoryOption {
  id: string;
  nameEn: string;
  parentId?: string | null;
}

const FILTER_KEYS = ["search", "category", "stock", "published", "featured"] as const;
type Filters = Record<(typeof FILTER_KEYS)[number], string>;

export function PaintingsList({ categories }: { categories: CategoryOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();

  const initial = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
  ) as Filters;
  const [filters, setFilters] = useState<Filters>(initial);
  const [busyId, setBusyId] = useState<string | null>(null);
  const search = useDebounced(filters.search);
  const query = { ...filters, search };

  // Filters live in the URL, so a refresh or a shared link shows the same list.
  const queryString = new URLSearchParams(
    Object.entries(query).filter(([, value]) => value) as [string, string][],
  ).toString();
  useEffect(() => {
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }, [queryString, pathname, router]);

  const list = usePagedList<AdminPaintingRow>("/api/admin/paintings", query);
  const filtered = Object.values(filters).some(Boolean);

  function set(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  async function toggle(row: AdminPaintingRow, field: "isPublished" | "isFeatured", next: boolean) {
    setBusyId(row.id);
    const result = await apiRequest<{ isPublished: boolean; isFeatured: boolean }>(
      `/api/admin/paintings/${row.id}`,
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
    toast.success(LIVE_MESSAGE, { label: "View", href: `/shop/${row.slug}` });
  }

  const title = (row: AdminPaintingRow) => (
    <Link
      href={`/admin/paintings/${row.id}`}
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
        <span className="block truncate text-xs text-muted-foreground">{row.categoryName}</span>
      </span>
    </Link>
  );

  // While an offer runs: the offer price, then the regular price struck through.
  const price = (row: AdminPaintingRow) =>
    row.offerPrice !== null ? (
      <span className="inline-flex flex-col items-end leading-tight">
        <span className="font-semibold text-success">{formatINR(row.offerPrice)}</span>
        <span className="text-xs text-muted-foreground line-through">{formatINR(row.price)}</span>
      </span>
    ) : (
      formatINR(row.price)
    );

  const columns: Column<AdminPaintingRow>[] = [
    { key: "title", header: "Painting", cell: title, className: "max-w-xs" },
    { key: "price", header: "Price", cell: price, align: "right" },
    { key: "size", header: "Size", cell: (row) => row.size, showFrom: "lg", className: "text-xs" },
    {
      key: "stock",
      header: "Stock",
      cell: (row) => <StatusBadge status={row.stock > 0 ? "available" : "sold"} />,
    },
    {
      key: "published",
      header: "Published",
      cell: (row) => (
        <Toggle
          checked={row.isPublished}
          label={`Published: ${row.titleEn}`}
          disabled={busyId === row.id}
          onChange={(next) => void toggle(row, "isPublished", next)}
        />
      ),
    },
    {
      key: "featured",
      header: "Featured",
      showFrom: "md",
      cell: (row) => (
        <Toggle
          checked={row.isFeatured}
          label={`Featured on home: ${row.titleEn}`}
          disabled={busyId === row.id}
          onChange={(next) => void toggle(row, "isFeatured", next)}
        />
      ),
    },
    {
      key: "updated",
      header: "Updated",
      showFrom: "lg",
      className: "text-xs text-muted-foreground",
      cell: (row) =>
        new Date(row.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={filters.search}
              onChange={(event) => set("search", event.target.value)}
              placeholder="Search title or slug"
              aria-label="Search paintings"
              className="pl-9"
              type="search"
            />
          </div>
          <ExportMenu resource="paintings" filters={query} />
        </div>
        <Select
          value={filters.category}
          onChange={(event) => set("category", event.target.value)}
          aria-label="Category"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.parentId ? "— " : ""}
              {category.nameEn}
            </option>
          ))}
        </Select>
        <Select
          value={filters.stock}
          onChange={(event) => set("stock", event.target.value)}
          aria-label="Stock"
        >
          <option value="">Available and sold</option>
          <option value="available">Available</option>
          <option value="sold">Sold</option>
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
        <Select
          value={filters.featured}
          onChange={(event) => set("featured", event.target.value)}
          aria-label="Featured"
        >
          <option value="">Featured or not</option>
          <option value="true">Featured on home</option>
          <option value="false">Not featured</option>
        </Select>
      </div>

      <DataTable
        caption="Paintings"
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
            ? {
                title: "No paintings match these filters.",
                description: "Clear a filter to see more.",
              }
            : {
                title: "No paintings yet.",
                description: "Add your first painting with a few photos.",
                action: (
                  <Link href="/admin/paintings/new" className={buttonVariants()}>
                    <Plus className="size-4" aria-hidden />
                    Add painting
                  </Link>
                ),
              }
        }
        card={(row) => (
          <div className="space-y-2">
            {title(row)}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold tabular-nums">{price(row)}</span>
              <StatusBadge status={row.stock > 0 ? "available" : "sold"} />
              <span className="text-xs text-muted-foreground">{row.size}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-6">
              <label className="flex items-center gap-2 text-sm">
                <Toggle
                  checked={row.isPublished}
                  label={`Published: ${row.titleEn}`}
                  disabled={busyId === row.id}
                  onChange={(next) => void toggle(row, "isPublished", next)}
                />
                Published
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Toggle
                  checked={row.isFeatured}
                  label={`Featured on home: ${row.titleEn}`}
                  disabled={busyId === row.id}
                  onChange={(next) => void toggle(row, "isFeatured", next)}
                />
                Featured
              </label>
            </div>
          </div>
        )}
      />
    </div>
  );
}
