import type { ReactNode } from "react";

/** Card wrapper for one account page section. */
export function AccountSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5 rounded-card border border-border bg-surface p-5 shadow-sm md:p-7">
      <header className="space-y-1">
        <h2 className="text-xl md:text-2xl">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </header>
      {children}
    </section>
  );
}
