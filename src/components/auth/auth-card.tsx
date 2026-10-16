import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section className="container flex justify-center py-8 md:py-12">
      <div className="w-full max-w-md space-y-6 rounded-card border border-border bg-surface p-6 shadow-sm md:p-8">
        <header className="space-y-2">
          <h1 className="text-[1.75rem] md:text-3xl">{title}</h1>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </header>
        {children}
        {footer ? (
          <footer className="text-center text-sm text-muted-foreground">{footer}</footer>
        ) : null}
      </div>
    </section>
  );
}
