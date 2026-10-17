import { describe, expect, it } from "vitest";
import { z } from "zod";
import { fail, handleRoute, ok } from "@/lib/api-response";
import { AppError } from "@/lib/errors";

const request = new Request("http://localhost/api/test");

describe("ok / fail", () => {
  it("wraps data and omits meta when absent", async () => {
    const body = await ok({ id: 1 }).json();
    expect(body).toEqual({ success: true, data: { id: 1 } });
  });

  it("includes pagination meta", async () => {
    const body = await ok([1], { nextCursor: "abc", hasMore: true }).json();
    expect(body.meta).toEqual({ nextCursor: "abc", hasMore: true });
  });

  it("uses the documented status for each error code", async () => {
    const response = fail("NOT_FOUND", "Missing");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      success: false,
      error: { code: "NOT_FOUND", message: "Missing" },
    });
  });
});

describe("handleRoute", () => {
  it("passes successful responses through", async () => {
    const handler = handleRoute(async () => ok({ pong: true }));
    const response = await handler(request);
    expect(response.status).toBe(200);
  });

  it("renders AppError with its status and headers", async () => {
    const handler = handleRoute(async () => {
      throw new AppError("RATE_LIMITED", "Slow down", { headers: { "Retry-After": "30" } });
    });
    const response = await handler(request);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
  });

  it("maps ZodError to VALIDATION_ERROR with field messages", async () => {
    const handler = handleRoute(async () => {
      z.object({
        pincode: z.string().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit pincode"),
      }).parse({
        pincode: "12",
      });
      return ok(null);
    });
    const response = await handler(request);
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fields.pincode).toBe("Enter a valid 6-digit pincode");
  });

  it("hides internals on unexpected errors and returns a request id", async () => {
    const handler = handleRoute(async () => {
      throw new Error("secret SQL detail");
    });
    const response = await handler(request);
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("secret SQL detail");
    expect(body.error.requestId).toBeTruthy();
  });
});
