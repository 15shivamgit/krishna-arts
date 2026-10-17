"use client";

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Scroll reveal: fade up once as an element enters the viewport (docs/specs/14-performance-and-motion.md).
//
// Progressive enhancement: the server renders the element fully visible. Only after hydration,
// and only if the element is below the fold and the visitor has not asked for reduced motion, is
// it marked `data-reveal="pending"` (opacity 0, shifted down) and then released to "done" by one
// shared IntersectionObserver. Without JavaScript, above the fold, or with reduced motion, the
// content is never hidden. Only opacity and transform change, so nothing shifts the layout.

type Listener = () => void;

let observer: IntersectionObserver | null = null;
const listeners = new WeakMap<Element, Listener>();

function sharedObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === "undefined") return null;
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer?.unobserve(entry.target);
        listeners.get(entry.target)?.();
        listeners.delete(entry.target);
      }
    },
    // Start a little before the element is fully inside, so it is settled by the time it is seen.
    { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
  );
  return observer;
}

/** Marks `element` pending (if it is below the fold) and returns a cleanup function. */
export function revealOnScroll(element: HTMLElement): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => undefined;
  const io = sharedObserver();
  if (!io) return () => undefined;
  // Already on screen when hydrated (above the fold): never hide it.
  if (element.getBoundingClientRect().top < window.innerHeight * 0.98) return () => undefined;

  element.dataset.reveal = "pending";
  listeners.set(element, () => {
    element.dataset.reveal = "done";
  });
  io.observe(element);
  return () => {
    io.unobserve(element);
    listeners.delete(element);
    delete element.dataset.reveal;
  };
}

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Stagger in milliseconds (use a small multiple of the item index, max about 300). */
  delay?: number;
}

export function Reveal({ children, as, className, delay = 0 }: RevealProps) {
  const Tag = as ?? "div";
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return revealOnScroll(element);
  }, []);

  const style = delay > 0 ? ({ "--reveal-delay": `${delay}ms` } as CSSProperties) : undefined;
  return (
    <Tag ref={ref} className={cn("reveal", className)} style={style}>
      {children}
    </Tag>
  );
}
