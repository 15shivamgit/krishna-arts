import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  certificatePdf,
  invoicePdf,
  packingSlipPdf,
  type DocumentAddress,
  type DocumentOrder,
  type ShopInfo,
} from "@/lib/pdf/documents";
import { getPrisma } from "@/lib/prisma";
import { readAllSettings } from "@/services/settings";

// Loads what each PDF needs from the order snapshots and Settings (05-integrations.md, PDFs).
// Access checks live in the routes: admin routes use adminRoute; customer routes (Phase 8) must
// scope the order to the signed-in user before calling these.

async function shopInfo(): Promise<ShopInfo> {
  const settings = await readAllSettings();
  const site = getEnv()
    .NEXT_PUBLIC_SITE_URL.replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  return {
    name: settings["site.name"],
    city: settings["site.city"],
    phone: settings["site.phone"],
    email: settings["site.email"],
    website: site,
    logoUrl: settings["site.logoUrl"],
  };
}

async function loadOrder(orderId: string): Promise<DocumentOrder & { status: string }> {
  const order = await getPrisma().order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { name: true, email: true } },
      items: { orderBy: { id: "asc" } },
      payments: { where: { status: { in: ["PAID", "REFUNDED"] } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!order) throw new AppError("NOT_FOUND", "This order does not exist.");
  return {
    orderNumber: order.orderNumber,
    date: order.placedAt ?? order.createdAt,
    status: order.status,
    customerName: order.user.name,
    customerEmail: order.user.email,
    address: order.addressSnapshot as unknown as DocumentAddress,
    lines: order.items.map((item) => ({
      title: item.titleSnapshot,
      size: item.sizeSnapshot,
      material: item.materialSnapshot,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    subtotal: order.subtotal,
    shippingCharge: order.shippingCharge,
    discount: order.discount,
    couponCode: order.couponCode,
    total: order.total,
    paymentStatus: order.paymentStatus,
    paymentReference: order.payments[0]?.razorpayPaymentId ?? null,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
  };
}

export interface PdfFile {
  filename: string;
  bytes: Uint8Array;
}

export async function orderInvoice(orderId: string): Promise<PdfFile> {
  const order = await loadOrder(orderId);
  if (order.paymentStatus === "PENDING" || order.paymentStatus === "FAILED") {
    throw new AppError("CONFLICT", "An invoice is made only after the payment is received.");
  }
  return {
    filename: `invoice-${order.orderNumber}.pdf`,
    bytes: await invoicePdf(order, await shopInfo()),
  };
}

export async function orderPackingSlip(orderId: string): Promise<PdfFile> {
  const order = await loadOrder(orderId);
  return {
    filename: `packing-slip-${order.orderNumber}.pdf`,
    bytes: await packingSlipPdf(order, await shopInfo()),
  };
}

export async function orderCertificate(orderId: string, itemId: string): Promise<PdfFile> {
  const item = await getPrisma().orderItem.findFirst({
    where: { id: itemId, orderId },
    include: {
      order: {
        select: {
          orderNumber: true,
          status: true,
          deliveredAt: true,
          user: { select: { name: true } },
        },
      },
    },
  });
  if (!item) throw new AppError("NOT_FOUND", "This painting is not in the order.");
  if (item.order.status !== "DELIVERED" || !item.certificateNumber) {
    throw new AppError(
      "CONFLICT",
      "The certificate is ready once the order is marked as delivered.",
    );
  }
  const settings = await readAllSettings();
  const bytes = await certificatePdf(
    {
      certificateNumber: item.certificateNumber,
      title: item.titleSnapshot,
      size: item.sizeSnapshot,
      material: item.materialSnapshot,
      image: item.imageSnapshot,
      orderNumber: item.order.orderNumber,
      date: item.order.deliveredAt ?? new Date(),
      buyerName: item.order.user.name,
      artistNames: settings["certificate.artistNames"],
      signatureUrl: settings["certificate.signatureUrl"],
      footerText: settings["certificate.footerText"],
    },
    await shopInfo(),
  );
  return { filename: `certificate-${item.certificateNumber}.pdf`, bytes };
}

/** "Download sample certificate" in Settings: today's settings, a sample painting. */
export async function sampleCertificate(): Promise<PdfFile> {
  const settings = await readAllSettings();
  const painting = await getPrisma().painting.findFirst({
    where: { deletedAt: null },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "asc" }],
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
  });
  const { formatSize } = await import("@/lib/size");
  const bytes = await certificatePdf(
    {
      certificateNumber: "KA-COA-SAMPLE",
      title: painting?.titleEn ?? "Radha Krishna under the Kadamba Tree",
      size: painting
        ? formatSize(Number(painting.widthCm), Number(painting.heightCm))
        : "45.7 × 61 cm (18 × 24 in)",
      material: painting?.material ?? "Gold foil on canvas",
      image: painting?.images[0]?.url ?? null,
      orderNumber: null,
      date: new Date(),
      buyerName: null,
      artistNames: settings["certificate.artistNames"],
      signatureUrl: settings["certificate.signatureUrl"],
      footerText: settings["certificate.footerText"],
      sample: true,
    },
    await shopInfo(),
  );
  return { filename: "certificate-sample.pdf", bytes };
}

export function pdfResponse(file: PdfFile, inline = true): Response {
  return new Response(Buffer.from(file.bytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="${file.filename}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
