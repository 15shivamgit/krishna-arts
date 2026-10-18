import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";

/**
 * Thin line above the header (Admin > Settings > Brand), e.g. a festival dispatch date. Not sticky,
 * so it scrolls away and the header keeps its height. A site path opens in the same tab.
 */
export function AnnouncementBar({ text, href }: { text: string; href: string | null }) {
  if (!text.trim()) return null;
  const content = (
    <>
      <span>{text}</span>
      {href ? <ArrowRight className="size-3.5 shrink-0" aria-hidden /> : null}
    </>
  );
  const className =
    "container flex min-h-9 items-center justify-center gap-1.5 py-1.5 text-center text-xs font-medium tracking-wide sm:text-sm";

  return (
    <div className="bg-footer text-footer-foreground">
      {href?.startsWith("/") ? (
        <Link href={href} className={`${className} underline-offset-4 hover:underline`}>
          {content}
        </Link>
      ) : href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${className} underline-offset-4 hover:underline`}
        >
          {content}
        </a>
      ) : (
        <p className={className}>{content}</p>
      )}
    </div>
  );
}
