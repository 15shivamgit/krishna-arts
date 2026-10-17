import { ChevronDown } from "lucide-react";
import type { FaqEntry } from "@/lib/faq";

// FAQ accordion (from Kratavo): native <details>/<summary>, so keyboard and screen readers work
// and no JavaScript is sent. With `twoColumns` the list splits into two independent accordions
// from the md breakpoint, so opening one never moves the other.

function Accordion({ items }: { items: FaqEntry[] }) {
  return (
    <div className="divide-y divide-border rounded-card border border-border bg-surface">
      {items.map((item, index) => (
        <details key={`${item.question}-${index}`} className="group px-5">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
            {item.question}
            <ChevronDown
              className="size-5 shrink-0 text-accent transition-transform duration-standard ease-smooth group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <p className="whitespace-pre-line pb-5 text-muted-foreground">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function FaqList({
  items,
  twoColumns = false,
}: {
  items: FaqEntry[];
  twoColumns?: boolean;
}) {
  if (!twoColumns || items.length < 2) return <Accordion items={items} />;
  const half = Math.ceil(items.length / 2);
  return (
    <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
      <Accordion items={items.slice(0, half)} />
      <Accordion items={items.slice(half)} />
    </div>
  );
}
