import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { changeCustomStatus, sendQuote } from "@/services/admin-custom-requests";
import {
  createCustomRequest,
  getCustomerRequest,
  listCustomerRequests,
  respondToQuote,
  startCustomPayment,
} from "@/services/custom-requests";
import { setPaymentGateway } from "@/services/payment-gateway";
import {
  confirmOnlinePayment,
  processRazorpayWebhook,
  verifyBrowserPayment,
} from "@/services/payments";
import { hasDatabase } from "../helpers/db";

// Custom paintings, customer side (Phase 9), on real rows ("zz-test-" prefix, removed afterwards)
// with a fake payment gateway: request -> quote -> accept -> advance -> READY -> balance ->
// SHIPPED -> DELIVERED, no double payment, no shipping before full payment, and another
// customer's request is a 404.

let session: { user: { id: string; role: string; email: string; name: string } } | null = null;
vi.mock("next-auth", async () => {
  const actual = await vi.importActual<typeof import("next-auth")>("next-auth");
  return { ...actual, getServerSession: async () => session };
});
vi.mock("next/cache", async () => {
  const actual = await vi.importActual<typeof import("next/cache")>("next/cache");
  return { ...actual, revalidateTag: vi.fn(), revalidatePath: vi.fn() };
});
vi.spyOn(console, "warn").mockImplementation(() => undefined);
vi.spyOn(console, "error").mockImplementation(() => undefined);

const PREFIX = "zz-test-custom-";
const KEY_SECRET = "test_key_secret_for_custom";
const WEBHOOK_SECRET = "test_webhook_secret_for_custom";
const CLOUD = "zztestcloud";
const prisma = getPrisma();
const run = Math.random().toString(36).slice(2, 7);
const ids = { owner: "", stranger: "", admin: "", address: "", strangerAddress: "" };
let gatewayCalls = 0;
let paymentSeq = 0;

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof AppError ? error.code : String(error);
  }
}

const sign = (orderId: string, paymentId: string) =>
  createHmac("sha256", KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
const paymentId = () => `pay_ZZC${run}${(paymentSeq += 1)}`;
const image = (name: string) =>
  `https://res.cloudinary.com/${CLOUD}/image/upload/v1712/krishna-arts/custom-requests/${name}.jpg`;

async function quoted(advancePercent: number, price = 2_000_000) {
  const { requestNumber } = await createCustomRequest(ids.owner, {
    description: `A gold foil Ganesha for our new home, test ${Math.random()}`,
    size: "24 × 36 in",
    colors: null,
    budgetMin: 1_500_000,
    budgetMax: 2_500_000,
    neededBy: null,
    images: [],
  });
  const row = await prisma.customRequest.findUniqueOrThrow({ where: { requestNumber } });
  await sendQuote(
    row.id,
    { quotedPrice: price, advancePercent, estimatedDays: 21, message: "Thank you" },
    ids.admin,
  );
  return { requestNumber, id: row.id };
}

describe.skipIf(!hasDatabase)("custom requests (customer side)", () => {
  beforeAll(async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_dummy";
    process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    process.env.CLOUDINARY_CLOUD_NAME = CLOUD;
    resetEnvCache();
    setPaymentGateway({
      isConfigured: () => true,
      createOrder: async () => {
        gatewayCalls += 1;
        return { id: `order_ZZC${run}${gatewayCalls}`, keyId: "rzp_test_dummy" };
      },
    });
    const user = (name: string, role: "CUSTOMER" | "ADMIN" = "CUSTOMER") =>
      prisma.user.create({
        data: { email: `${PREFIX}${name}-${run}@example.com`, name, role, phone: "+919876500010" },
      });
    ids.owner = (await user("owner")).id;
    ids.stranger = (await user("stranger")).id;
    ids.admin = (await user("admin", "ADMIN")).id;
    const address = (userId: string) =>
      prisma.address.create({
        data: {
          userId,
          fullName: "Asha",
          phone: "+919876500010",
          line1: "12 Boring Road",
          city: "Patna",
          state: "Bihar",
          pincode: "800001",
          country: "IN",
          isDefault: true,
        },
      });
    ids.address = (await address(ids.owner)).id;
    ids.strangerAddress = (await address(ids.stranger)).id;
  });

  afterAll(async () => {
    setPaymentGateway(null);
    const users = (
      await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    await prisma.customRequest.deleteMany({ where: { userId: { in: users } } });
    await prisma.address.deleteMany({ where: { userId: { in: users } } });
    await prisma.webhookEvent.deleteMany({ where: { eventId: { startsWith: `evt_ZZC${run}` } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  });

  it("a request takes only our uploaded photos, and a double send makes one request", async () => {
    const input = {
      description: "Radha Krishna with a Madhubani border for the living room",
      size: null,
      colors: "Red and gold",
      budgetMin: null,
      budgetMax: 2_500_000,
      neededBy: null,
      images: [image("ref1")],
    };
    expect(
      await codeOf(
        createCustomRequest(ids.owner, { ...input, images: ["https://evil.example/x.jpg"] }),
      ),
    ).toBe("VALIDATION_ERROR");
    const first = await createCustomRequest(ids.owner, input);
    // A resend (slow network, second tap) returns the same request.
    const again = await createCustomRequest(ids.owner, input);
    expect(first.requestNumber).toMatch(/^KAC-\d{4}-\d{4,}$/);
    expect(again.requestNumber).toBe(first.requestNumber);
    expect(
      await prisma.customRequest.count({
        where: { userId: ids.owner, description: input.description },
      }),
    ).toBe(1);
    const detail = await getCustomerRequest(ids.owner, first.requestNumber);
    expect(detail).toMatchObject({
      status: "REQUESTED",
      quote: null,
      due: null,
      canRespond: false,
    });
    expect(detail?.images).toEqual([image("ref1")]);
  });

  it("another customer's request does not exist for them (page, API, answer and pay)", async () => {
    const { requestNumber } = await quoted(50);
    expect(await getCustomerRequest(ids.stranger, requestNumber)).toBeNull();
    expect(await codeOf(respondToQuote(ids.stranger, requestNumber, { accept: false }))).toBe(
      "NOT_FOUND",
    );
    expect(await codeOf(startCustomPayment(ids.stranger, requestNumber, 1_000_000))).toBe(
      "NOT_FOUND",
    );
    expect((await listCustomerRequests(ids.stranger, { limit: 20 })).items).toHaveLength(0);
    // The owner cannot use someone else's saved address either.
    expect(
      await codeOf(
        respondToQuote(ids.owner, requestNumber, { accept: true, addressId: ids.strangerAddress }),
      ),
    ).toBe("NOT_FOUND");

    const route = await import("@/app/api/custom-requests/[requestNumber]/route");
    const call = () =>
      (
        route.GET as unknown as (
          r: Request,
          c: { params: Promise<Record<string, string>> },
        ) => Promise<Response>
      )(new Request("http://localhost:3000/api/custom-requests/x"), {
        params: Promise.resolve({ requestNumber }),
      });
    session = { user: { id: ids.stranger, role: "CUSTOMER", email: "s@example.com", name: "S" } };
    expect((await call()).status).toBe(404);
    session = { user: { id: ids.owner, role: "CUSTOMER", email: "o@example.com", name: "O" } };
    expect((await call()).status).toBe(200);
    session = null;
    expect((await call()).status).toBe(401);
  });

  it("request -> quote -> accept -> advance -> READY -> balance -> SHIPPED -> DELIVERED", async () => {
    const { requestNumber, id } = await quoted(50);
    // Paying needs the quote accepted with a delivery address first.
    expect(await codeOf(startCustomPayment(ids.owner, requestNumber, 1_000_000))).toBe("CONFLICT");
    const accepted = await respondToQuote(ids.owner, requestNumber, {
      accept: true,
      addressId: ids.address,
    });
    expect(accepted).toEqual({ status: "QUOTED", due: { stage: "advance", amount: 1_000_000 } });
    expect(await codeOf(startCustomPayment(ids.owner, requestNumber, 999_900))).toBe("CONFLICT");

    const advance = await startCustomPayment(ids.owner, requestNumber, 1_000_000);
    expect(advance).toMatchObject({ stage: "advance", amount: 1_000_000 });
    const pay = paymentId();
    // Someone else's account cannot confirm it, even with a real signature.
    expect(
      await codeOf(
        verifyBrowserPayment(
          {
            razorpayOrderId: advance.razorpayOrderId,
            razorpayPaymentId: pay,
            signature: sign(advance.razorpayOrderId, pay),
          },
          ids.stranger,
        ),
      ),
    ).toBe("NOT_FOUND");
    const confirmed = await verifyBrowserPayment(
      {
        razorpayOrderId: advance.razorpayOrderId,
        razorpayPaymentId: pay,
        signature: sign(advance.razorpayOrderId, pay),
      },
      ids.owner,
    );
    expect(confirmed).toMatchObject({ kind: "confirmed", target: "custom", requestNumber });
    // The webhook for the same payment arriving later changes nothing.
    const replay = await confirmOnlinePayment({
      razorpayOrderId: advance.razorpayOrderId,
      razorpayPaymentId: pay,
      amount: 1_000_000,
    });
    expect(replay.kind).toBe("already-paid");

    let detail = await getCustomerRequest(ids.owner, requestNumber);
    expect(detail).toMatchObject({
      status: "ACCEPTED",
      paid: 1_000_000,
      balanceDue: 1_000_000,
      canRespond: false,
      due: { stage: "balance", amount: 1_000_000 },
    });
    expect(detail?.address?.city).toBe("Patna");

    // Cannot ship before fully paid.
    expect(
      await codeOf(
        changeCustomStatus(
          id,
          {
            from: "ACCEPTED",
            to: "SHIPPED",
            courierName: "DTDC",
            trackingNumber: "D1",
            note: null,
          },
          ids.admin,
        ),
      ),
    ).toBe("CONFLICT");
    const step = (from: "ACCEPTED" | "IN_PROGRESS", to: "IN_PROGRESS" | "READY") =>
      changeCustomStatus(
        id,
        { from, to, courierName: null, trackingNumber: null, note: null },
        ids.admin,
      );
    await step("ACCEPTED", "IN_PROGRESS");
    await step("IN_PROGRESS", "READY");
    expect(
      await codeOf(
        changeCustomStatus(
          id,
          { from: "READY", to: "SHIPPED", courierName: "DTDC", trackingNumber: "D1", note: null },
          ids.admin,
        ),
      ),
    ).toBe("CONFLICT");

    // Balance through the webhook (the customer closed the tab).
    const balance = await startCustomPayment(ids.owner, requestNumber, 1_000_000);
    expect(balance.stage).toBe("balance");
    const body = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: paymentId(),
            order_id: balance.razorpayOrderId,
            amount: 1_000_000,
            currency: "INR",
          },
        },
      },
    };
    const rawBody = JSON.stringify(body);
    const result = await processRazorpayWebhook({
      rawBody,
      eventId: `evt_ZZC${run}1`,
      signature: createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex"),
    });
    expect(result.status).toBe("processed");

    // Cannot pay twice: nothing is due any more.
    expect(await codeOf(startCustomPayment(ids.owner, requestNumber, 1_000_000))).toBe("CONFLICT");
    await changeCustomStatus(
      id,
      { from: "READY", to: "SHIPPED", courierName: "DTDC", trackingNumber: "D1", note: null },
      ids.admin,
    );
    await changeCustomStatus(
      id,
      { from: "SHIPPED", to: "DELIVERED", courierName: null, trackingNumber: null, note: null },
      ids.admin,
    );
    detail = await getCustomerRequest(ids.owner, requestNumber);
    expect(detail).toMatchObject({
      status: "DELIVERED",
      paid: 2_000_000,
      balanceDue: 0,
      due: null,
      trackingNumber: "D1",
    });
    expect(detail?.payments.map((p) => p.kind)).toEqual(["ADVANCE", "BALANCE"]);
    expect(detail?.timeline.map((entry) => entry.status)).toEqual([
      "REQUESTED",
      "QUOTED",
      "ACCEPTED",
      "IN_PROGRESS",
      "READY",
      "SHIPPED",
      "DELIVERED",
    ]);
  });

  it("two advance attempts that both go through: counted once each, extra flagged for refund", async () => {
    const { requestNumber, id } = await quoted(60, 1_000_000);
    await respondToQuote(ids.owner, requestNumber, { accept: true, addressId: ids.address });
    const first = await startCustomPayment(ids.owner, requestNumber, 600_000);
    const second = await startCustomPayment(ids.owner, requestNumber, 600_000);
    expect(
      (
        await prisma.payment.findUniqueOrThrow({
          where: { razorpayOrderId: first.razorpayOrderId },
        })
      ).status,
    ).toBe("FAILED");
    expect(
      (
        await confirmOnlinePayment({
          razorpayOrderId: second.razorpayOrderId,
          razorpayPaymentId: paymentId(),
          amount: 600_000,
        })
      ).kind,
    ).toBe("confirmed");
    // The replaced attempt still succeeds at Razorpay a moment later.
    expect(
      (
        await confirmOnlinePayment({
          razorpayOrderId: first.razorpayOrderId,
          razorpayPaymentId: paymentId(),
          amount: 600_000,
        })
      ).kind,
    ).toBe("confirmed");
    const row = await prisma.customRequest.findUniqueOrThrow({
      where: { id },
      include: { history: true },
    });
    expect(row.status).toBe("ACCEPTED");
    expect(
      row.history.filter((h) => h.toStatus === "ACCEPTED" && h.fromStatus === "QUOTED"),
    ).toHaveLength(1);
    expect(row.history.some((h) => h.note?.includes("more than the price"))).toBe(true);
    const detail = await getCustomerRequest(ids.owner, requestNumber);
    expect(detail).toMatchObject({ paid: 1_200_000, balanceDue: 0, due: null });
    expect(JSON.stringify(detail)).not.toContain("more than the price");
  });

  it("decline closes the quote; money arriving afterwards is flagged for refund", async () => {
    const { requestNumber } = await quoted(50);
    await respondToQuote(ids.owner, requestNumber, { accept: true, addressId: ids.address });
    const started = await startCustomPayment(ids.owner, requestNumber, 1_000_000);
    expect(
      await respondToQuote(ids.owner, requestNumber, { accept: false, reason: "Too costly" }),
    ).toEqual({ status: "DECLINED", due: null });
    expect(await codeOf(respondToQuote(ids.owner, requestNumber, { accept: false }))).toBe(
      "CONFLICT",
    );
    expect(await codeOf(startCustomPayment(ids.owner, requestNumber, 1_000_000))).toBe("CONFLICT");
    const late = await confirmOnlinePayment({
      razorpayOrderId: started.razorpayOrderId,
      razorpayPaymentId: paymentId(),
      amount: 1_000_000,
    });
    expect(late.kind).toBe("paid-after-cancel");
    const detail = await getCustomerRequest(ids.owner, requestNumber);
    expect(detail).toMatchObject({
      status: "DECLINED",
      declineReason: "Too costly",
      paid: 1_000_000,
    });
    expect(detail?.timeline.at(-1)).toMatchObject({
      status: "DECLINED",
      note: "Declined by the customer: Too costly",
    });
  });

  it("a quote with no advance is accepted at once; an edited quote needs the new amount", async () => {
    const free = await quoted(0, 1_500_000);
    expect(
      await respondToQuote(ids.owner, free.requestNumber, { accept: true, addressId: ids.address }),
    ).toEqual({ status: "ACCEPTED", due: null });
    expect((await getCustomerRequest(ids.owner, free.requestNumber))?.due).toEqual({
      stage: "balance",
      amount: 1_500_000,
    });

    const edited = await quoted(100, 1_000_000);
    await respondToQuote(ids.owner, edited.requestNumber, { accept: true, addressId: ids.address });
    const old = await startCustomPayment(ids.owner, edited.requestNumber, 1_000_000);
    expect(old.stage).toBe("full");
    await sendQuote(
      edited.id,
      { quotedPrice: 1_200_000, advancePercent: 100, estimatedDays: 30, message: null },
      ids.admin,
    );
    expect(
      (await prisma.payment.findUniqueOrThrow({ where: { razorpayOrderId: old.razorpayOrderId } }))
        .status,
    ).toBe("FAILED");
    expect(await codeOf(startCustomPayment(ids.owner, edited.requestNumber, 1_000_000))).toBe(
      "CONFLICT",
    );
    expect((await startCustomPayment(ids.owner, edited.requestNumber, 1_200_000)).amount).toBe(
      1_200_000,
    );
  });
});
