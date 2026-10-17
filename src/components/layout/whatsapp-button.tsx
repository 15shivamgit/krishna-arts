"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Link } from "@/i18n/navigation";
import { whatsappHref } from "@/lib/whatsapp";

// Floating chat button on every page. The number comes from Admin > Settings > Contact; until it
// is set the button opens the Contact page (a made-up number would send customers to a stranger).
// A painting page sets its own message ("I am interested in <title> (<link>)") with
// <WhatsAppTopic>, and the button uses it while that page is open.

let topic: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setTopic(next: string | null) {
  topic = next;
  for (const listener of listeners) listener();
}

/** Renders nothing; while mounted, the floating button pre-fills `message`. */
export function WhatsAppTopic({ message }: { message: string }) {
  useEffect(() => {
    setTopic(message);
    return () => setTopic(null);
  }, [message]);
  return null;
}

const className =
  "fixed bottom-5 right-4 z-30 inline-flex size-14 items-center justify-center rounded-full bg-success text-destructive-foreground shadow-lg transition-transform duration-micro ease-smooth hover:scale-105 md:right-6";

export function WhatsAppButton({
  number,
  message,
  label,
}: {
  number: string | null;
  message: string;
  label: string;
}) {
  const current = useSyncExternalStore(
    subscribe,
    () => topic,
    () => null,
  );
  const href = whatsappHref(number, current ?? message);
  const icon = <MessageCircle className="size-7" strokeWidth={1.5} aria-hidden />;

  if (!href) {
    return (
      // No prefetch: the button is always on screen, and the Contact form's code is not needed until
      // the visitor taps it.
      <Link href="/contact" prefetch={false} aria-label={label} title={label} className={className}>
        {icon}
      </Link>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={className}
    >
      {icon}
    </a>
  );
}
