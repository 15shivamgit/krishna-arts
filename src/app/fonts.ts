import { Noto_Sans_Devanagari, Playfair_Display, Poppins } from "next/font/google";

// Self-hosted by next/font, only the weights in use (docs/specs/09-design.md). Shared by the store
// and admin root layouts.

export const bodyFont = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

// One weight only: two weights pull the 38 KB variable file (14-performance-and-motion.md).
// Still preloaded: without it the late swap shifted the Shop page (CLS 0.11 in a Lighthouse run).
export const headingFont = Playfair_Display({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-heading",
  display: "swap",
});

// Attached only on Hindi pages (its variable is applied only there), so English pages stay light.
export const devanagariFont = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  variable: "--font-devanagari",
  display: "swap",
  preload: false,
});
