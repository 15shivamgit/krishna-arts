import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";

// The browser only receives the message groups its client components use (14-performance-and-
// motion.md): every page gets the core groups; pages with forms add theirs with <ClientMessages>.
// Server components read all messages on the server and are not affected.

/** Used by client components on every page: header, menu, search, cart, wishlist, errors, hero, gallery. */
export const CORE_NAMESPACES = [
  "nav",
  "cart",
  "home",
  "painting",
  "error",
  "errors",
  "validation",
  "wishlist",
  "search",
];

export async function pickMessages(namespaces: readonly string[]): Promise<AbstractIntlMessages> {
  const all = await getMessages();
  return Object.fromEntries(
    [...new Set([...CORE_NAMESPACES, ...namespaces])]
      .filter((key) => key in all)
      .map((key) => [key, all[key]!]),
  ) as AbstractIntlMessages;
}

/** Gives the client components inside it the core groups plus `namespaces`. */
export async function ClientMessages({
  namespaces,
  children,
}: {
  namespaces: readonly string[];
  children: ReactNode;
}) {
  return (
    <NextIntlClientProvider messages={await pickMessages(namespaces)}>
      {children}
    </NextIntlClientProvider>
  );
}
