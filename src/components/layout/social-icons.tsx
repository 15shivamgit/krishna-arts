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
