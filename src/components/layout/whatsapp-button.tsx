import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const className =
  "fixed bottom-5 right-4 z-30 inline-flex size-14 items-center justify-center rounded-full bg-success text-destructive-foreground shadow-lg transition-transform duration-micro ease-smooth hover:scale-105 md:right-6";

/**
 * Floating chat button on every page. Until the owners enter a real number (Admin > Settings >
 * Contact) it opens the Contact page instead: a made-up number would send customers to a stranger.
 * Phase 6 passes the painting name on painting pages.
 */
export async function WhatsAppButton({
  number,
  message,
}: {
  number: string | null;
  message?: string;
}) {
  const t = await getTranslations("whatsapp");
  const digits = number?.replace(/\D/g, "") ?? "";
  const icon = <MessageCircle className="size-7" strokeWidth={1.5} aria-hidden />;

  if (digits.length < 10) {
    return (
      <Link href="/contact" aria-label={t("label")} title={t("label")} className={className}>
        {icon}
      </Link>
    );
  }
  return (
    <a
      href={`https://wa.me/${digits}?text=${encodeURIComponent(message ?? t("message"))}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("label")}
      title={t("label")}
      className={className}
    >
      {icon}
    </a>
  );
}
