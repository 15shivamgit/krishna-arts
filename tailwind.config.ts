import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// Token names match Kratavo so its components work unchanged; values are Krishna Arts colours
// (src/app/globals.css, docs/specs/09-design.md). color-mix keeps opacity modifiers (bg-primary/10) working.
const token = (name: string) =>
  `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1rem", md: "1.5rem", lg: "2rem" },
      screens: { "2xl": "1152px" },
    },
    extend: {
      colors: {
        background: token("--background"),
        surface: token("--surface"),
        "surface-muted": token("--surface-muted"),
        foreground: token("--foreground"),
        "muted-foreground": token("--muted-foreground"),
        border: token("--border"),
        input: token("--border"),
        ring: token("--accent"),
        primary: { DEFAULT: token("--primary"), foreground: token("--primary-foreground") },
        secondary: { DEFAULT: token("--secondary"), foreground: token("--secondary-foreground") },
        accent: { DEFAULT: token("--accent"), foreground: token("--accent-foreground") },
        highlight: { DEFAULT: token("--highlight"), foreground: token("--highlight-foreground") },
        success: token("--success"),
        warning: token("--warning"),
        destructive: {
          DEFAULT: token("--destructive"),
          foreground: token("--destructive-foreground"),
        },
        footer: { DEFAULT: token("--footer"), foreground: token("--footer-foreground") },
        brand: token("--brand"),
        maroon: token("--maroon"),
        navy: token("--navy"),
        "logo-plate": token("--logo-plate"),
      },
      // --font-devanagari exists only on Hindi pages; an undefined var() without a fallback would
      // invalidate the whole font-family and drop the page to Times, so each var has one.
      fontFamily: {
        sans: ["var(--font-body, system-ui)", "var(--font-devanagari, system-ui)", "sans-serif"],
        heading: ["var(--font-heading, Georgia)", "var(--font-devanagari, serif)", "serif"],
      },
      borderRadius: { btn: "10px", input: "10px", card: "16px", media: "12px" },
      boxShadow: {
        sm: "0 1px 2px rgb(43 29 22 / 0.05)",
        md: "0 8px 24px rgb(43 29 22 / 0.08)",
        lg: "0 16px 48px rgb(43 29 22 / 0.12)",
      },
      // Motion tokens (docs/specs/14-performance-and-motion.md). transform and opacity only.
      transitionTimingFunction: { smooth: "cubic-bezier(0.2, 0, 0, 1)" },
      transitionDuration: { micro: "150ms", standard: "250ms", reveal: "500ms" },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(16px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "cart-bounce": {
          "0%, 100%": { transform: "translateY(0)" },
          "35%": { transform: "translateY(-5px)" },
          "65%": { transform: "translateY(1px)" },
        },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        // Slow push-in on the active hero picture, and the slide dot filling as a progress bar.
        "hero-zoom": { from: { transform: "scale(1)" }, to: { transform: "scale(1.06)" } },
        progress: { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } },
        // Fades out at the end so nothing is left behind once it has crossed.
        "gold-sheen": {
          "0%": { transform: "translateX(-120%) skewX(-20deg)", opacity: "0" },
          "15%": { opacity: "1" },
          "80%": { opacity: "1" },
          "100%": { transform: "translateX(320%) skewX(-20deg)", opacity: "0" },
        },
      },
      animation: {
        "fade-up": "fade-up 500ms cubic-bezier(0.2, 0, 0, 1) both",
        "fade-in": "fade-in 200ms cubic-bezier(0.2, 0, 0, 1) both",
        "cart-bounce": "cart-bounce 300ms cubic-bezier(0.2, 0, 0, 1)",
        shimmer: "shimmer 1.6s ease-in-out infinite",
        "hero-zoom": "hero-zoom 8s ease-out both",
        progress: "progress linear both",
        "gold-sheen": "gold-sheen 1.2s cubic-bezier(0.2, 0, 0, 1) 300ms both",
      },
    },
  },
  plugins: [animate],
};

export default config;
