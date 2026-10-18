"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { StoreImage } from "@/components/storefront/store-image";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { HeroBanner } from "@/services/catalog";

const AUTOPLAY_MS = 6000;
// Full width on phones and tablets, 86% of the window from 1024 px (the neighbours peek in).
const SLIDE_SIZES = "(min-width: 1024px) 86vw, 100vw";

function BannerLink({
  href,
  className,
  children,
}: {
  href: string | null;
  className?: string;
  children: ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

/**
 * Home hero (from Kratavo): up to 3 banners on CSS scroll snap, so swiping works natively with no
 * carousel library. From 1024 px the current banner is centred with rounded corners and its
 * neighbours peek in at the sides (layout idea from memeraki.com). Autoplay (6 s) pauses on hover,
 * focus or touch and never runs with reduced motion. Only the first picture loads eagerly and it
 * is never faded in (largest paint).
 */
export function HeroSlider({ slides }: { slides: HeroBanner[] }) {
  const t = useTranslations("home");
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const goTo = useCallback(
    (next: number) => {
      const track = trackRef.current;
      if (!track || slides.length === 0) return;
      const target = (next + slides.length) % slides.length;
      const slide = track.children[target] as HTMLElement | undefined;
      if (!slide) return;
      // Centre the slide (full width on phones, so this is simply its start there).
      const left = slide.offsetLeft - (track.clientWidth - slide.clientWidth) / 2;
      track.scrollTo({ left, behavior: "smooth" });
      setIndex(target);
    },
    [slides.length],
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const [first, second] = [...track.children] as HTMLElement[];
        const step = first && second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
        if (step > 0) setIndex(Math.round(track.scrollLeft / step));
      });
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => goTo(index + 1), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, slides.length, index, goTo]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("heroLabel")}
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div
        ref={trackRef}
        className="relative flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] lg:gap-4 lg:px-[7%] lg:pt-6 [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, slideIndex) => {
          const first = slideIndex === 0;
          // A picture-only banner (owner request 2026-10-18) has no overlay or gradient.
          const hasText = Boolean(
            slide.title || slide.subtitle || (slide.ctaLabel && slide.ctaHref),
          );
          // The picture still needs a name for screen readers when the banner links somewhere.
          const alt = slide.title || t("slide", { number: slideIndex + 1, total: slides.length });
          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={t("slide", { number: slideIndex + 1, total: slides.length })}
              className={cn(
                "relative w-full shrink-0 snap-center transition-opacity duration-standard ease-smooth lg:w-[86%] lg:overflow-hidden lg:rounded-card",
                slideIndex !== index && "lg:opacity-60",
              )}
            >
              <BannerLink
                href={slide.ctaHref}
                className="relative block aspect-[4/5] overflow-hidden sm:aspect-[16/8] lg:aspect-[16/7]"
              >
                <span
                  className={cn(
                    "absolute inset-0 block",
                    slideIndex === index &&
                      slides.length > 1 &&
                      "animate-hero-zoom motion-reduce:animate-none",
                  )}
                >
                  {slide.mobileImageUrl ? (
                    <>
                      <span className="absolute inset-0 sm:hidden">
                        <StoreImage
                          src={slide.mobileImageUrl}
                          alt={alt}
                          sizes={SLIDE_SIZES}
                          priority={first}
                        />
                      </span>
                      <span className="absolute inset-0 hidden sm:block">
                        <StoreImage
                          src={slide.imageUrl}
                          alt={alt}
                          sizes={SLIDE_SIZES}
                          priority={first}
                        />
                      </span>
                    </>
                  ) : (
                    <StoreImage
                      src={slide.imageUrl}
                      alt={alt}
                      sizes={SLIDE_SIZES}
                      priority={first}
                    />
                  )}
                </span>
                {/* Dark gradient at the bottom keeps the white copy readable on any photo. */}
                {hasText ? (
                  <span
                    aria-hidden
                    className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
                  />
                ) : null}
              </BannerLink>
              {hasText ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-0">
                  <div className="container pb-12 sm:pb-14">
                    <div className="max-w-xl space-y-2 text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]">
                      {slide.title ? (
                        <h2 className="text-balance text-white">{slide.title}</h2>
                      ) : null}
                      {slide.subtitle ? (
                        <p className="text-base text-white/90 md:text-lg">{slide.subtitle}</p>
                      ) : null}
                      {slide.ctaLabel && slide.ctaHref ? (
                        <div className="pointer-events-auto pt-2 [text-shadow:none]">
                          <BannerLink
                            href={slide.ctaHref}
                            className={buttonVariants({ size: "lg" })}
                          >
                            {slide.ctaLabel}
                          </BannerLink>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {slides.length > 1 ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-black/30 px-2 backdrop-blur">
              {slides.map((slide, dotIndex) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goTo(dotIndex)}
                  aria-label={t("showSlide", { number: dotIndex + 1 })}
                  aria-current={dotIndex === index ? "true" : undefined}
                  className="inline-flex size-7 items-center justify-center"
                >
                  <span className="relative block h-1.5 w-6 overflow-hidden rounded-full bg-white/40">
                    <span
                      key={`${dotIndex === index ? index : "idle"}-${paused}`}
                      style={{ animationDuration: `${AUTOPLAY_MS}ms` }}
                      className={cn(
                        "absolute inset-0 block origin-left rounded-full bg-white",
                        dotIndex !== index && "scale-x-0",
                        dotIndex === index &&
                          !paused &&
                          "animate-progress motion-reduce:animate-none",
                      )}
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-y-0 left-2 right-2 hidden items-center justify-between md:flex">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label={t("previous")}
              className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-sm hover:bg-surface"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              aria-label={t("next")}
              className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-sm hover:bg-surface"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
