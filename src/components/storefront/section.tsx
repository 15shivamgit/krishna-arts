import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/reveal";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** A home/about section with a heading, optional intro and "see all" link, revealed on scroll. */
export function Section({
  title,
  intro,
  link,
  children,
  className,
  id,
}: {
  title: string;
  intro?: string;
  link?: { href: string; label: string };
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("container py-12 md:py-16", className)}>
      <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-3 md:mb-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-secondary">{title}</h2>
          {/* Thin foil-gold rule under every section title. */}
          <span aria-hidden className="block h-0.5 w-14 bg-brand" />
          {intro ? <p className="text-muted-foreground">{intro}</p> : null}
        </div>
        {link ? (
          <Link
            href={link.href}
            className="text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            {link.label} →
          </Link>
        ) : null}
      </Reveal>
      <Reveal>{children}</Reveal>
    </section>
  );
}
