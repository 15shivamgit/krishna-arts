import { Award, type LucideIcon } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

/**
 * Home band with the owners' real awards (Settings > Home and About) and the shop's promises
 * (handmade, certificate, packing, payment), in place of made-up "trusted by thousands" numbers.
 */
export function AwardsBand({
  title,
  awards,
  promises,
}: {
  title: string;
  awards: readonly string[];
  promises: readonly { icon: LucideIcon; label: string }[];
}) {
  if (awards.length === 0 && promises.length === 0) return null;
  return (
    <section className="border-y border-border bg-surface-muted/60">
      <div className="container space-y-8 py-12 md:py-14">
        {awards.length > 0 ? (
          <Reveal className="space-y-5">
            <div className="space-y-2 text-center">
              <h2 className="text-secondary">{title}</h2>
              <span aria-hidden className="mx-auto block h-0.5 w-14 bg-brand" />
            </div>
            <ul
              className={cn(
                "grid gap-3",
                awards.length >= 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2",
              )}
            >
              {awards.map((award) => (
                <li
                  key={award}
                  className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-sm"
                >
                  <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[#f2d48a]/40 text-primary">
                    <Award className="size-6" strokeWidth={1.5} aria-hidden />
                  </span>
                  <span className="font-medium leading-snug">{award}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        ) : null}

        {promises.length > 0 ? (
          <ul
            className={cn(
              "grid gap-4 border-t border-border pt-8",
              awards.length === 0 && "border-t-0 pt-0",
              promises.length >= 4 ? "grid-cols-2 md:grid-cols-4" : "grid-cols-1 sm:grid-cols-3",
            )}
          >
            {promises.map((item, index) => (
              <Reveal
                as="li"
                key={item.label}
                delay={index * 80}
                className="flex flex-col items-center gap-2 text-center"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface text-primary shadow-sm">
                  <item.icon className="size-6" strokeWidth={1.5} aria-hidden />
                </span>
                <span className="text-sm font-medium">{item.label}</span>
              </Reveal>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
