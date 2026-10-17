import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { hasDatabase } from "./helpers/db";

// Every route file under src/app/api/admin is discovered from disk (from Kratavo), so a new admin
// endpoint is covered automatically: an anonymous caller gets 401 and a CUSTOMER gets 403 on
// every exported method, before any validation or database work happens.

let currentSession: { user: { id: string; role: string; email: string; name: string } } | null =
  null;

vi.mock("next-auth", async () => {
  const actual = await vi.importActual<typeof import("next-auth")>("next-auth");
  return { ...actual, getServerSession: async () => currentSession };
});

const ADMIN_API_ROOT = path.resolve(__dirname, "../src/app/api/admin");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const PREFIX = "zz-test-endpoints-";

function findRouteFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return findRouteFiles(full);
    return entry === "route.ts" ? [full] : [];
  });
}

type Handler = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Promise<Response>;

const routeFiles = findRouteFiles(ADMIN_API_ROOT);

describe("admin API discovery", () => {
  it("finds the admin routes", () => {
    expect(routeFiles.length).toBeGreaterThanOrEqual(20);
  });
});

describe.skipIf(!hasDatabase)("every admin endpoint enforces the ADMIN role", () => {
  let customerId = "";
  let adminId = "";

  beforeAll(async () => {
    const prisma = getPrisma();
    const suffix = Math.random().toString(36).slice(2, 8);
    const customer = await prisma.user.create({
      data: { email: `${PREFIX}cust-${suffix}@example.com`, name: "Customer", role: "CUSTOMER" },
    });
    const admin = await prisma.user.create({
      data: { email: `${PREFIX}admin-${suffix}@example.com`, name: "Admin", role: "ADMIN" },
    });
    customerId = customer.id;
    adminId = admin.id;
  });

  afterAll(async () => {
    await getPrisma().user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  });

  beforeEach(() => {
    currentSession = null;
  });

  const anyParams = new Proxy({}, { get: () => "x" }) as Record<string, string>;

  for (const file of routeFiles) {
    const relative = path.relative(ADMIN_API_ROOT, file).replace(/\\/g, "/");

    it(`${relative}: anonymous 401, customer 403, stale admin token 403`, async () => {
      const routeModule = (await import(/* @vite-ignore */ file)) as Record<string, unknown>;
      const exported = METHODS.filter((method) => typeof routeModule[method] === "function");
      expect(exported.length, `${relative} exports no handler`).toBeGreaterThan(0);

      for (const method of exported) {
        const handler = routeModule[method] as Handler;
        const request = () =>
          new Request("http://localhost:3000/api/admin/test", {
            method,
            headers: { "content-type": "application/json", origin: "http://localhost:3000" },
            body: method === "GET" ? undefined : "{}",
          });
        const context = { params: Promise.resolve(anyParams) };

        currentSession = null;
        expect((await handler(request(), context)).status, `${method} ${relative} anonymous`).toBe(
          401,
        );

        currentSession = {
          user: { id: customerId, role: "CUSTOMER", email: "c@example.com", name: "Customer" },
        };
        expect((await handler(request(), context)).status, `${method} ${relative} customer`).toBe(
          403,
        );

        // A token that still says ADMIN for an account that is not one must be refused: the role
        // is read from the database, not trusted from the token.
        currentSession = {
          user: { id: customerId, role: "ADMIN", email: "c@example.com", name: "Customer" },
        };
        expect((await handler(request(), context)).status, `${method} ${relative} stale`).toBe(403);
      }
    });
  }

  it("an admin session passes the gate (reaches validation, not 401/403)", async () => {
    currentSession = {
      user: { id: adminId, role: "ADMIN", email: "a@example.com", name: "Admin" },
    };
    const route = (await import("@/app/api/admin/categories/route")) as unknown as Record<
      string,
      Handler
    >;
    const response = await route.POST!(
      new Request("http://localhost:3000/api/admin/categories", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: "{}",
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
  });

  it("rejects cross-origin writes even for an admin (CSRF)", async () => {
    currentSession = {
      user: { id: adminId, role: "ADMIN", email: "a@example.com", name: "Admin" },
    };
    const route = (await import("@/app/api/admin/categories/route")) as unknown as Record<
      string,
      Handler
    >;
    const response = await route.POST!(
      new Request("http://localhost:3000/api/admin/categories", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example" },
        body: JSON.stringify({ nameEn: "Evil" }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(403);
  });
});
