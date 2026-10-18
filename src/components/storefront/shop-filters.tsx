"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { SHOP_FILTER_KEYS } from "@/lib/shop-filters";

export interface ShopFilterLabels {
  search: string;
  searchPlaceholder: string;
  filters: string;
  category: string;
  allCategories: string;
  size: string;
  anySize: string;
  sizeSmall: string;
  sizeMedium: string;
  sizeLarge: string;
  price: string;
  minPrice: string;
  maxPrice: string;
  showSold: string;
  sort: string;
  sortNewest: string;
  sortPriceAsc: string;
  sortPriceDesc: string;
  clear: string;
}

type Key = (typeof SHOP_FILTER_KEYS)[number];

/**
 * Shop filters (07-pages.md). Every change goes into the URL, so a filtered shop can be shared on
 * WhatsApp; the server renders the matching paintings. Search and prices wait until typing stops.
 */
export function ShopFilters({
  categories,
  labels,
  current,
}: {
  categories: { slug: string; name: string }[];
  labels: ShopFilterLabels;
  /** The filters in the URL, from the server: the form is in the first HTML (no shift). */
  current: Partial<Record<Key, string>>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const fromUrl = () =>
    Object.fromEntries(SHOP_FILTER_KEYS.map((key) => [key, current[key] ?? ""])) as Record<
      Key,
      string
    >;
  // Shown at once when changed (a ticked box stays ticked); the list follows when the URL updates.
  const [values, setValues] = useState(fromUrl);
  const paramsKey = JSON.stringify(current);
  useEffect(() => {
    setValues(fromUrl());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read only when the URL changes
  }, [paramsKey]);
  const read = (key: Key) => values[key];
  const [search, setSearch] = useState(read("search"));
  const [minPrice, setMinPrice] = useState(read("minPrice"));
  const [maxPrice, setMaxPrice] = useState(read("maxPrice"));
  const [open, setOpen] = useState(() =>
    SHOP_FILTER_KEYS.some((key) => key !== "sort" && read(key)),
  );

  function apply(changes: Partial<Record<Key, string>>) {
    const merged = { ...values, ...changes } as Record<Key, string>;
    setValues(merged);
    const next = new URLSearchParams();
    for (const key of SHOP_FILTER_KEYS) {
      const value = merged[key];
      if (value && !(key === "sort" && value === "newest")) next.set(key, value);
    }
    const query = next.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  // Typed values settle for 400 ms before they filter the list.
  useEffect(() => {
    if (search === read("search") && minPrice === read("minPrice") && maxPrice === read("maxPrice"))
      return;
    const timer = window.setTimeout(
      () =>
        apply({
          search: search.trim(),
          minPrice: minPrice.replace(/\D/g, ""),
          maxPrice: maxPrice.replace(/\D/g, ""),
        }),
      400,
    );
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing starts the timer
  }, [search, minPrice, maxPrice]);

  const active = SHOP_FILTER_KEYS.some((key) => key !== "sort" && read(key));

  const controls = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
      <label className="space-y-1 text-sm font-medium">
        <span>{labels.category}</span>
        <Select
          value={read("category")}
          onChange={(event) => apply({ category: event.target.value })}
        >
          <option value="">{labels.allCategories}</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </Select>
      </label>
      <label className="space-y-1 text-sm font-medium">
        <span>{labels.size}</span>
        <Select value={read("size")} onChange={(event) => apply({ size: event.target.value })}>
          <option value="">{labels.anySize}</option>
          <option value="small">{labels.sizeSmall}</option>
          <option value="medium">{labels.sizeMedium}</option>
          <option value="large">{labels.sizeLarge}</option>
        </Select>
      </label>
      <fieldset className="space-y-1 text-sm font-medium">
        <legend>{labels.price}</legend>
        <div className="flex items-center gap-2">
          <Input
            inputMode="numeric"
            value={minPrice}
            onChange={(event) => setMinPrice(event.target.value)}
            placeholder={labels.minPrice}
            aria-label={`${labels.price} ${labels.minPrice}`}
          />
          <span aria-hidden>–</span>
          <Input
            inputMode="numeric"
            value={maxPrice}
            onChange={(event) => setMaxPrice(event.target.value)}
            placeholder={labels.maxPrice}
            aria-label={`${labels.price} ${labels.maxPrice}`}
          />
        </div>
      </fieldset>
      <label className="space-y-1 text-sm font-medium">
        <span>{labels.sort}</span>
        <Select
          value={read("sort") || "newest"}
          onChange={(event) => apply({ sort: event.target.value })}
        >
          <option value="newest">{labels.sortNewest}</option>
          <option value="price-asc">{labels.sortPriceAsc}</option>
          <option value="price-desc">{labels.sortPriceDesc}</option>
        </Select>
      </label>
      <Checkbox
        label={labels.showSold}
        checked={read("sold") === "1"}
        onChange={(event) => apply({ sold: event.target.checked ? "1" : "" })}
        className="lg:pb-0"
      />
    </div>
  );

  return (
    <div className="space-y-3" aria-busy={pending}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={labels.searchPlaceholder}
            aria-label={labels.search}
            className="pl-9"
            enterKeyHint="search"
          />
        </div>
        {active ? (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setMinPrice("");
              setMaxPrice("");
              apply({
                search: "",
                category: "",
                tag: "",
                size: "",
                minPrice: "",
                maxPrice: "",
                sold: "",
              });
            }}
            className="inline-flex h-11 shrink-0 items-center gap-1 rounded-btn px-3 text-sm text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
            <span className="hidden sm:inline">{labels.clear}</span>
            <span className="sr-only sm:hidden">{labels.clear}</span>
          </button>
        ) : null}
      </div>
      {/* Phones: the filters fold behind a button (open when one is in use); always shown from lg. */}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="shop-filters"
        className="flex min-h-11 w-full items-center gap-2 rounded-card border border-border bg-surface px-3 text-sm font-medium lg:hidden"
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        {labels.filters}
      </button>
      <div
        id="shop-filters"
        className={cn(
          "rounded-card border border-border bg-surface p-3 lg:block lg:p-4",
          open ? "block" : "hidden",
        )}
      >
        {controls}
      </div>
    </div>
  );
}
