import { TriangleAlert } from "lucide-react";

/**
 * Shown while editing a saved item whose slug no longer matches the stored one. There is no
 * redirect table, so the old link stops working.
 */
export function SlugChangeWarning({
  saved,
  current,
  pathPrefix,
}: {
  saved: string | null | undefined;
  current: string;
  /** "/shop" for paintings, "/shop?category=" for categories. */
  pathPrefix: string;
}) {
  const next = current.trim();
  if (!saved || !next || next === saved) return null;

  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-btn border border-warning bg-surface-muted px-3 py-2 text-sm text-warning"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        The web address changes from <strong>{`${pathPrefix}${saved}`}</strong> to{" "}
        <strong>{`${pathPrefix}${next}`}</strong>. Old links shared on WhatsApp or Google will stop
        working. Change it only if you must.
      </span>
    </p>
  );
}
