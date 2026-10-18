import { MessageCircle } from "lucide-react";
import { StoreImage } from "@/components/storefront/store-image";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { PaintingDetail } from "@/services/catalog";

/**
 * Home "Artist's pick" (layout idea from memeraki.com's founder's pick): one painting large, its
 * story on a maroon card, a buy button with the price and a WhatsApp question. Server component.
 */
export function Spotlight({
  painting,
  buyLabel,
  ask,
}: {
  painting: PaintingDetail;
  buyLabel: string;
  ask: { href: string; label: string } | null;
}) {
  const image = painting.images[0];
  // The first paragraph is enough here; the painting page has the rest.
  const story = painting.description?.split(/\n\s*\n/)[0]?.trim();

  return (
    <div className="grid items-center gap-8 md:grid-cols-[5fr_6fr] md:gap-12">
      <Link
        href={`/shop/${painting.slug}`}
        className="group relative mx-auto block aspect-[4/5] w-full max-w-md overflow-hidden rounded-card border border-border bg-surface-muted shadow-lg"
      >
        <StoreImage
          src={image?.url}
          alt={image?.alt ?? painting.title}
          sizes="(min-width: 768px) 40vw, 90vw"
          fit="contain"
          className="transition-transform duration-standard ease-smooth motion-reduce:transform-none md:group-hover:scale-[1.03]"
        />
      </Link>
      <div className="space-y-4">
        <h3 className="text-balance font-heading text-2xl font-semibold text-secondary md:text-3xl">
          {painting.title}
        </h3>
        <p className="text-sm text-muted-foreground">
          {painting.category} · {painting.size}
        </p>
        <div className="space-y-5 rounded-card bg-gradient-to-br from-[#5c1620] to-[#7a1f2b] p-5 text-white shadow-md md:p-6">
          {story ? <p className="leading-relaxed text-white/90">{story}</p> : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href={`/shop/${painting.slug}`}
              className={buttonVariants({ variant: "highlight", size: "lg", className: "flex-1" })}
            >
              {buyLabel}
            </Link>
            {ask ? (
              <a
                href={ask.href}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "flex-1 border-white/70 bg-transparent text-white hover:bg-white/10 hover:text-white",
                )}
              >
                <MessageCircle className="size-4" aria-hidden />
                {ask.label}
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
