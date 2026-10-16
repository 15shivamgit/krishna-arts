import { Noto_Sans_Devanagari, Playfair_Display, Poppins } from "next/font/google";

// Self-hosted by next/font, only the weights in use (docs/specs/09-design.md). Shared by the store
// and admin root layouts.

export const bodyFont = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

export const headingFont = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600"],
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
