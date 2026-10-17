import { MessageCircle } from "lucide-react";
import type { SiteInfo } from "@/lib/site-info";
import { cn } from "@/lib/utils";

// Social links as round icon buttons (footer). Brand marks are drawn here as simple outline
// icons (lucide has no brand icons); links come from Admin > Settings > Social.

type Network = SiteInfo["social"][number]["label"] | "WhatsApp";

function Icon({ network }: { network: Network }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "size-5",
    "aria-hidden": true,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (network) {
    case "Instagram":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" />
        </svg>
      );
    case "Facebook":
      return (
        <svg {...common}>
          <path d="M15 3.5h-2.2A3.8 3.8 0 0 0 9 7.3V10H6.5v3.5H9v7h3.5v-7h2.6l.6-3.5h-3.2V7.6c0-.6.4-1 1-1H15z" />
        </svg>
      );
    case "YouTube":
      return (
        <svg {...common}>
          <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
          <path d="M10.2 9.4v5.2l4.4-2.6z" fill="currentColor" />
        </svg>
      );
    case "X":
      return (
        <svg {...common}>
          <path d="M4.5 4h4.2l10.8 16h-4.2z" />
          <path d="M19.5 4l-6.4 7.2M4.5 20l6.4-7.2" />
        </svg>
      );
    case "Pinterest":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M10.6 20.6l1.6-7" />
          <path d="M9.4 13.2c-.6-2.9 1-5.7 3.6-5.7 2.2 0 3.4 1.5 3.2 3.6-.2 2.5-1.6 4.2-3.4 4.2-1.2 0-2-.8-1.8-1.9" />
        </svg>
      );
    case "LinkedIn":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M8 10.5V16M8 7.6v.1M11.5 16v-5.5M11.5 13c0-1.7 1-2.6 2.3-2.6s2.2.9 2.2 2.6V16" />
        </svg>
      );
    case "Threads":
      return (
        <svg {...common}>
          <path d="M16.6 10.3c-.5-2.4-2.2-3.6-4.5-3.6-3 0-5 2.3-5 5.6 0 3.4 2 5.8 5.2 5.8 2.6 0 4.6-1.6 4.6-4 0-2.6-2.4-3.6-5-3.1-1.6.3-2.6 1.3-2.4 2.5.2 1.3 1.6 1.9 3 1.6 1.7-.4 2.3-1.9 2.2-3.8" />
          <path d="M19.5 7.5A9 9 0 1 0 21 13" />
        </svg>
      );
    default:
      return <MessageCircle className="size-5" aria-hidden />;
  }
}

export function SocialIcons({
  links,
  label,
  className,
}: {
  links: { network: Network; href: string }[];
  /** e.g. (name) => `Follow us on ${name}` */
  label: (network: Network) => string;
  className?: string;
}) {
  if (links.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {links.map((link) => (
        <li key={link.network}>
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label(link.network)}
            title={link.network}
            className="flex size-11 items-center justify-center rounded-full border border-footer-foreground/30 text-footer-foreground transition-colors duration-micro hover:border-brand hover:bg-footer-foreground/10 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Icon network={link.network} />
          </a>
        </li>
      ))}
    </ul>
  );
}
