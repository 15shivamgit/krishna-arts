"use client";

import { Clock, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useDebounced } from "@/components/admin/use-debounced";
import { StoreImage } from "@/components/storefront/store-image";
import { useRouter } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { PaintingCard } from "@/services/catalog";

// Header search with suggestions (from Kratavo): 2+ characters, 250 ms pause, up to 5 paintings,
// arrow keys / Enter / Esc, and the last five searches when the field is empty. Enter opens the
// shop filtered by the words. On phones a search icon opens a full-width bar under the header.

const RECENT_KEY = "ka:recent-searches";
const MAX_RECENT = 5;
const MIN_CHARS = 2;

type Option =
  | {
      kind: "painting";
      id: string;
      href: string;
      label: string;
      price: number;
      image: string | null;
    }
  | { kind: "recent"; id: string; href: string; label: string }
  | { kind: "all"; id: string; href: string; label: string };

function readRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function writeRecent(term: string): void {
  try {
    const next = [
      term,
      ...readRecent().filter((item) => item.toLowerCase() !== term.toLowerCase()),
    ];
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next.slice(0, MAX_RECENT)));
  } catch {
    // Blocked storage: recent searches are only a convenience.
  }
}

const shopHref = (term: string) => `/shop?search=${encodeURIComponent(term)}`;

export function SearchBox({ className }: { className?: string }) {
  const t = useTranslations("search");
  const locale = useLocale();
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false); // phone bar
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState("");
  const [results, setResults] = useState<{ term: string; items: PaintingCard[] } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(text.trim(), 250);

  useEffect(() => {
    if (debounced.length < MIN_CHARS) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const query = new URLSearchParams({ search: debounced, limit: "5", locale });
        const response = await fetch(`/api/paintings?${query}`, { signal: controller.signal });
        const json = (await response.json()) as { success: boolean; data?: PaintingCard[] };
        setResults({ term: debounced, items: json.success && json.data ? json.data : [] });
      } catch {
        // Aborted by a newer keystroke, or offline.
      }
    })();
    return () => controller.abort();
  }, [debounced, locale]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setFocused(false);
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const term = text.trim();
  const fresh = results !== null && results.term === term;
  const options: Option[] = [];
  if (term.length >= MIN_CHARS && fresh) {
    for (const painting of results.items) {
      options.push({
        kind: "painting",
        id: `p-${painting.id}`,
        href: `/shop/${painting.slug}`,
        label: painting.title,
        price: painting.price,
        image: painting.image,
      });
    }
    options.push({ kind: "all", id: "all", href: shopHref(term), label: t("seeAll", { term }) });
  } else if (term.length === 0) {
    for (const item of recent) {
      options.push({ kind: "recent", id: `r-${item}`, href: shopHref(item), label: item });
    }
  }
  const listVisible = focused && options.length > 0;
  const noResults = focused && term.length >= MIN_CHARS && fresh && results.items.length === 0;

  function go(href: string, searched?: string) {
    if (searched) writeRecent(searched);
    setFocused(false);
    setOpen(false);
    setActive(-1);
    router.push(href);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const chosen = active >= 0 ? options[active] : undefined;
    if (chosen) {
      go(chosen.href, chosen.kind === "recent" ? chosen.label : term || undefined);
      return;
    }
    if (term.length < MIN_CHARS) {
      setMessage(t("min"));
      return;
    }
    go(shopHref(term), term);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && options.length > 0) {
      event.preventDefault();
      setFocused(true);
      setActive((current) => (current + 1) % options.length);
    } else if (event.key === "ArrowUp" && options.length > 0) {
      event.preventDefault();
      setActive((current) => (current <= 0 ? options.length - 1 : current - 1));
    } else if (event.key === "Escape") {
      setFocused(false);
      setActive(-1);
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className={cn("contents", className)}>
      <button
        type="button"
        className="ml-auto inline-flex size-11 items-center justify-center rounded-btn text-foreground transition-colors duration-micro hover:bg-surface-muted hover:text-primary lg:hidden"
        aria-label={open ? t("close") : t("open")}
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          window.setTimeout(() => inputRef.current?.focus(), 0);
        }}
      >
        {open ? (
          <X className="size-5" strokeWidth={1.5} aria-hidden />
        ) : (
          <Search className="size-5" strokeWidth={1.5} aria-hidden />
        )}
      </button>

      <div
        className={cn(
          open
            ? "absolute inset-x-0 top-full z-40 border-b border-border bg-background p-3 shadow-md lg:static lg:border-0 lg:p-0 lg:shadow-none"
            : "hidden lg:block",
          "lg:mx-auto lg:w-full lg:min-w-40 lg:max-w-xl lg:flex-1",
        )}
      >
        <form role="search" onSubmit={onSubmit} className="relative">
          <label htmlFor={`${listId}-input`} className="sr-only">
            {t("label")}
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden
          />
          <input
            ref={inputRef}
            id={`${listId}-input`}
            type="search"
            role="combobox"
            aria-expanded={listVisible}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              active >= 0 && options[active] ? `${listId}-${options[active].id}` : undefined
            }
            autoComplete="off"
            enterKeyHint="search"
            placeholder={t("placeholder")}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setActive(-1);
              setMessage(null);
            }}
            onFocus={() => {
              setFocused(true);
              setRecent(readRecent());
            }}
            onKeyDown={onKeyDown}
            className="h-11 w-full rounded-btn border border-border bg-surface pl-9 pr-3 text-base placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring lg:h-10 lg:text-sm"
          />

          {listVisible || noResults || message ? (
            <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-card border border-border bg-surface shadow-lg lg:min-w-80">
              {listVisible ? (
                <ul
                  id={listId}
                  role="listbox"
                  aria-label={t("suggestions")}
                  className="max-h-[70vh] overflow-y-auto py-1"
                >
                  {term.length === 0 ? (
                    <li
                      role="presentation"
                      className="px-4 pb-1 pt-2 text-xs uppercase tracking-wide text-muted-foreground"
                    >
                      {t("recent")}
                    </li>
                  ) : null}
                  {options.map((option, index) => (
                    <li
                      key={option.id}
                      id={`${listId}-${option.id}`}
                      role="option"
                      aria-selected={index === active}
                    >
                      <a
                        href={`${locale === "hi" ? "/hi" : ""}${option.href}`}
                        tabIndex={-1}
                        onClick={(event) => {
                          event.preventDefault();
                          go(option.href, option.kind === "recent" ? option.label : term);
                        }}
                        onMouseEnter={() => setActive(index)}
                        className={cn(
                          "flex min-h-11 items-center gap-3 px-4 py-2 text-sm",
                          index === active ? "bg-surface-muted" : "",
                        )}
                      >
                        {option.kind === "painting" ? (
                          <>
                            <span className="relative aspect-[4/5] w-9 shrink-0 overflow-hidden rounded-media bg-surface-muted">
                              <StoreImage src={option.image} alt="" sizes="36px" />
                            </span>
                            <span className="min-w-0 flex-1 truncate">{option.label}</span>
                            <span className="shrink-0 font-medium tabular-nums text-primary">
                              {formatINR(option.price)}
                            </span>
                          </>
                        ) : option.kind === "recent" ? (
                          <>
                            <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                            <span className="truncate">{option.label}</span>
                          </>
                        ) : (
                          <span className="font-medium text-primary">{option.label}</span>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
              {noResults ? (
                <p className="px-4 py-3 text-sm text-muted-foreground">{t("none", { term })}</p>
              ) : null}
              {message ? (
                <p role="alert" className="px-4 py-3 text-sm text-destructive">
                  {message}
                </p>
              ) : null}
            </div>
          ) : null}
        </form>
      </div>
    </div>
  );
}
