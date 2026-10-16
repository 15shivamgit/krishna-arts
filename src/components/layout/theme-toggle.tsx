"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

/** Light / dark switch. Both icons render and swap with CSS (`dark:`), so there is no hydration flash. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const { setTheme, resolvedTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label={t("toggleTheme")}
      title={t("toggleTheme")}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-btn text-foreground transition-colors duration-micro ease-smooth hover:bg-surface-muted hover:text-primary",
        className,
      )}
    >
      <Moon className="size-5 dark:hidden" strokeWidth={1.5} aria-hidden />
      <Sun className="hidden size-5 dark:block" strokeWidth={1.5} aria-hidden />
    </button>
  );
}
