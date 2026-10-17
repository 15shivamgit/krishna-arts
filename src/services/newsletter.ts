import type { Prisma } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { pageArgs, toPage, type Page } from "@/lib/pagination";
import { getPrisma } from "@/lib/prisma";

// Footer "Join our community" (07-pages.md, Footer; from Kratavo): emails are stored for the
// owners to export from Admin > Subscribers. The site sends no newsletters itself.

/** Stores the address once; a second sign-up with the same email changes nothing. */
export async function subscribeToNewsletter(email: string, locale: string): Promise<void> {
  await getPrisma().newsletterSubscriber.upsert({
    where: { email },
    create: { email, locale: locale === "hi" ? "hi" : "en" },
    update: {},
  });
}

export interface SubscriberRow {
  id: string;
  email: string;
  locale: string;
  createdAt: string;
}

export async function listSubscribers(query: {
  search?: string | undefined;
  cursor?: string | undefined;
  limit: number;
}): Promise<Page<SubscriberRow>> {
  const where: Prisma.NewsletterSubscriberWhereInput = query.search
    ? { email: { contains: query.search.toLowerCase() } }
    : {};
  const [rows, total] = await Promise.all([
    getPrisma().newsletterSubscriber.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...pageArgs(query),
    }),
    getPrisma().newsletterSubscriber.count({ where }),
  ]);
  const page = toPage(rows, query.limit);
  return {
    items: page.items.map((row) => ({
      id: row.id,
      email: row.email,
      locale: row.locale,
      createdAt: row.createdAt.toISOString(),
    })),
    meta: { ...page.meta, total },
  };
}

export async function deleteSubscriber(id: string): Promise<void> {
  const removed = await getPrisma().newsletterSubscriber.deleteMany({ where: { id } });
  if (removed.count === 0) throw new AppError("NOT_FOUND", "This subscriber was already removed.");
}
