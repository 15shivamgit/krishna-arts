import { Lock } from "lucide-react";

export interface TimelineEntry {
  id: string;
  title: string;
  note: string | null;
  internal: boolean;
  by: string;
  createdAt: string;
}

/** Status history, newest first. Internal notes are marked and never shown to customers. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="space-y-4 border-l-2 border-border pl-4">
      {[...entries].reverse().map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden
            className={`absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full ${entry.internal ? "bg-muted-foreground" : "bg-primary"}`}
          />
          <p className="text-sm font-medium">
            {entry.internal ? (
              <span className="inline-flex items-center gap-1">
                <Lock className="size-3.5" aria-hidden />
                Internal note
              </span>
            ) : (
              entry.title
            )}
          </p>
          {entry.note ? (
            <p className="whitespace-pre-line text-sm text-muted-foreground">{entry.note}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {new Date(entry.createdAt).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            · {entry.by}
          </p>
        </li>
      ))}
    </ol>
  );
}
