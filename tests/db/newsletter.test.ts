import { afterAll, describe, expect, it } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { deleteSubscriber, listSubscribers, subscribeToNewsletter } from "@/services/newsletter";
import { hasDatabase } from "../helpers/db";

// Footer newsletter: one row per address, a bot filling the hidden field is ignored, admins can
// find and remove an address.

const PREFIX = "zz-test-news-";
const run = Math.random().toString(36).slice(2, 7);
const prisma = getPrisma();

describe.skipIf(!hasDatabase)("newsletter", () => {
  afterAll(async () => {
    await prisma.newsletterSubscriber.deleteMany({ where: { email: { startsWith: PREFIX } } });
  });

  it("stores an address once and lets the admin remove it", async () => {
    const email = `${PREFIX}${run}@example.com`;
    await subscribeToNewsletter(email, "hi");
    await subscribeToNewsletter(email, "en");
    const found = await listSubscribers({ search: `${PREFIX}${run}`, limit: 20 });
    expect(found.items).toHaveLength(1);
    expect(found.items[0]).toMatchObject({ email, locale: "hi" });
    await deleteSubscriber(found.items[0]!.id);
    expect((await listSubscribers({ search: `${PREFIX}${run}`, limit: 20 })).items).toHaveLength(0);
  });

  it("the public route accepts people and silently ignores the bot field", async () => {
    const { POST } = await import("@/app/api/newsletter/route");
    const send = (body: object) =>
      (
        POST as unknown as (
          r: Request,
          c: { params: Promise<Record<string, string>> },
        ) => Promise<Response>
      )(
        new Request("http://localhost:3000/api/newsletter", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({}) },
      );
    const person = `${PREFIX}${run}-p@example.com`;
    const bot = `${PREFIX}${run}-b@example.com`;
    expect((await send({ email: person })).status).toBe(201);
    expect((await send({ email: bot, website: "http://spam" })).status).toBe(201);
    expect((await send({ email: "not-an-email" })).status).toBe(400);
    expect(await prisma.newsletterSubscriber.count({ where: { email: person } })).toBe(1);
    expect(await prisma.newsletterSubscriber.count({ where: { email: bot } })).toBe(0);
  });
});
