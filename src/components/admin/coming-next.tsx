import { Construction } from "lucide-react";

/** Placeholder for admin modules built in Phase 5 (docs/tasks/phase-5.md). */
export function ComingNext({ title, what }: { title: string; what: string }) {
  return (
    <section className="rounded-card border border-dashed border-border bg-surface p-8 text-center">
      <Construction
        className="mx-auto size-8 text-muted-foreground"
        strokeWidth={1.5}
        aria-hidden
      />
      <h1 className="mt-3 text-2xl text-secondary">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{what}</p>
    </section>
  );
}
