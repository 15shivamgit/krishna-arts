import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { isTransactionConflict, withConflictRetry } from "@/lib/db-transaction";

function conflict(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("write conflict or deadlock", {
    code: "P2034",
    clientVersion: "test",
  });
}

const noSleep = vi.fn(async () => undefined);

describe("withConflictRetry", () => {
  it("returns immediately when the operation succeeds", async () => {
    const operation = vi.fn(async () => "ok");
    await expect(withConflictRetry(operation, { sleep: noSleep })).resolves.toBe("ok");
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("retries on P2034 and then succeeds", async () => {
    let calls = 0;
    const result = await withConflictRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw conflict();
        return calls;
      },
      { sleep: noSleep },
    );
    expect(result).toBe(3);
  });

  it("gives up after maxAttempts and rethrows the conflict", async () => {
    const operation = vi.fn(async () => {
      throw conflict();
    });
    await expect(withConflictRetry(operation, { maxAttempts: 3, sleep: noSleep })).rejects.toThrow(
      /write conflict/,
    );
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it("does not retry other errors", async () => {
    const operation = vi.fn(async () => {
      throw new Error("boom");
    });
    await expect(withConflictRetry(operation, { sleep: noSleep })).rejects.toThrow("boom");
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("recognises MySQL deadlock messages from the driver adapter", () => {
    expect(isTransactionConflict(new Error("Deadlock found when trying to get lock"))).toBe(true);
    expect(isTransactionConflict(new Error("unique constraint"))).toBe(false);
  });
});
