"use client";

import { ChevronDown, Download, FileSpreadsheet, FileText, Table2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface ExportMenuProps {
  /** Export resource name: orders, paintings, customers or custom-requests. */
  resource: string;
  /** The filters currently applied on the screen. Empty values are ignored. */
  filters?: Record<string, string | undefined>;
  /** Always sent, even for "everything" (for example the customer an order list belongs to). */
  fixed?: Record<string, string | undefined>;
}

const FORMATS = [
  { id: "xlsx", label: "Excel (.xlsx)", icon: FileSpreadsheet },
  { id: "csv", label: "CSV (.csv)", icon: Table2 },
  { id: "pdf", label: "PDF (.pdf)", icon: FileText },
] as const;

function toQuery(...sources: (Record<string, string | undefined> | undefined)[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const source of sources) {
    for (const [key, value] of Object.entries(source ?? {})) {
      if (value) params.set(key, value);
    }
  }
  return params;
}

/** "Export" button on admin list screens: choose filtered or all records, then a file format. */
export function ExportMenu({ resource, filters, fixed }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"filtered" | "all">("filtered");
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const applied = Object.values(filters ?? {}).filter(Boolean).length;

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const href = (format: string) => {
    const params = toQuery(scope === "filtered" ? filters : undefined, fixed);
    params.set("format", format);
    return `/api/admin/export/${resource}?${params.toString()}`;
  };

  return (
    <div ref={root} className="relative">
      <Button
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Download className="size-4" aria-hidden />
        Export
        <ChevronDown className="size-4" aria-hidden />
      </Button>

      {open ? (
        <div
          id={panelId}
          className="absolute left-0 z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-card border border-border bg-surface p-3 shadow-lg sm:left-auto sm:right-0"
        >
          <fieldset className="mb-3 space-y-2">
            <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              What to export
            </legend>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="radio"
                name={`${panelId}-scope`}
                checked={scope === "filtered"}
                onChange={() => setScope("filtered")}
                className="mt-1"
              />
              <span>
                Current view
                <span className="block text-xs text-muted-foreground">
                  {applied > 0
                    ? `${applied} filter${applied === 1 ? "" : "s"} applied`
                    : "No filters applied"}
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="radio"
                name={`${panelId}-scope`}
                checked={scope === "all"}
                onChange={() => setScope("all")}
                className="mt-1"
              />
              <span>
                Everything
                <span className="block text-xs text-muted-foreground">
                  All records, ignoring filters
                </span>
              </span>
            </label>
          </fieldset>

          <ul className="space-y-1 border-t border-border pt-2">
            {FORMATS.map(({ id, label, icon: Icon }) => (
              <li key={id}>
                <a
                  href={href(id)}
                  download
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center gap-2 rounded-btn px-2 text-sm hover:bg-surface-muted"
                >
                  <Icon className="size-4 text-muted-foreground" aria-hidden />
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Up to 10,000 rows per file. Contains customer details: store it safely.
          </p>
        </div>
      ) : null}
    </div>
  );
}
