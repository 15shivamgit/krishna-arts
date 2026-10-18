import { rgb } from "pdf-lib";
import { countryName } from "@/lib/countries";
import { COLORS, formatDateIST, loadImage, MARGIN, PdfWriter, rupees } from "@/lib/pdf/pdf-kit";

// Invoice, packing slip and certificate of authenticity (05-integrations.md, PDFs). They are
// built from the order's snapshots, so an old order prints the same even after a painting or a
// setting changes. Invoice and slip are English; names and addresses may be Hindi.

export interface ShopInfo {
  name: string;
  city: string | null;
  phone: string | null;
  email: string | null;
  website: string;
  logoUrl: string | null;
}

export interface DocumentAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface DocumentOrder {
  orderNumber: string;
  date: Date;
  customerName: string;
  customerEmail: string;
  address: DocumentAddress;
  lines: { title: string; size: string; material: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  shippingCharge: number;
  /** Coupon discount (0 without a coupon) and its code. */
  discount: number;
  couponCode: string | null;
  total: number;
  paymentStatus: string;
  paymentReference: string | null;
  courierName: string | null;
  trackingNumber: string | null;
}

function addressLines(address: DocumentAddress): string[] {
  return [
    address.fullName,
    address.line1,
    ...(address.line2 ? [address.line2] : []),
    `${address.city}, ${address.state} ${address.pincode}`,
    countryName(address.country, "en"),
    `Phone: ${address.phone}`,
  ];
}

async function header(
  pdf: PdfWriter,
  shop: ShopInfo,
  title: string,
  subtitle: string[],
): Promise<void> {
  const logo = await loadImage(pdf.doc, shop.logoUrl);
  let textX = MARGIN;
  if (logo) {
    const size = pdf.image(logo, MARGIN, pdf.y, 48, 48);
    textX = MARGIN + size.width + 10;
  }
  pdf.textAt(shop.name, textX, { size: 18, serif: true, color: COLORS.maroon });
  const contact = [shop.city, shop.phone, shop.email, shop.website].filter(Boolean).join("  ·  ");
  pdf.textAt(contact, textX, { size: 8, color: COLORS.muted }, "left", pdf.y + 24);

  const right = pdf.pageSize.width - MARGIN;
  pdf.textAt(title, right, { size: 16, bold: true, color: COLORS.ink }, "right");
  subtitle.forEach((line, index) => {
    pdf.textAt(line, right, { size: 9, color: COLORS.muted }, "right", pdf.y + 22 + index * 12);
  });
  pdf.space(62);
  pdf.rule({ color: COLORS.gold, thickness: 1.2 });
  pdf.space(14);
}

function block(
  pdf: PdfWriter,
  label: string,
  lines: string[],
  x: number,
  top: number,
  width: number,
): number {
  pdf.textAt(label.toUpperCase(), x, { size: 7.5, bold: true, color: COLORS.muted }, "left", top);
  let y = top + 13;
  for (const line of lines) {
    for (const part of pdf.wrap(line, width, { size: 9.5 })) {
      pdf.textAt(part, x, { size: 9.5 }, "left", y);
      y += 13;
    }
  }
  return y;
}

export async function invoicePdf(order: DocumentOrder, shop: ShopInfo): Promise<Uint8Array> {
  const pdf = await PdfWriter.create({
    title: `Invoice ${order.orderNumber}`,
    footer: `${shop.name} · ${shop.website} · This is a computer-generated invoice and needs no signature.`,
  });
  await header(pdf, shop, "Invoice", [
    `Order ${order.orderNumber}`,
    `Date ${formatDateIST(order.date)}`,
  ]);

  const half = pdf.contentWidth / 2 - 10;
  const top = pdf.y;
  const left = block(
    pdf,
    "Billed to",
    [order.customerName, order.customerEmail],
    MARGIN,
    top,
    half,
  );
  const right = block(
    pdf,
    "Shipped to",
    addressLines(order.address),
    MARGIN + half + 20,
    top,
    half,
  );
  pdf.y = Math.max(left, right) + 14;

  // Items table
  const cols = {
    item: MARGIN + 6,
    qty: MARGIN + pdf.contentWidth - 170,
    price: MARGIN + pdf.contentWidth - 90,
    amount: MARGIN + pdf.contentWidth - 6,
  };
  pdf.band(20);
  pdf.textAt("Painting", cols.item, { size: 8.5, bold: true }, "left", pdf.y + 6);
  pdf.textAt("Qty", cols.qty, { size: 8.5, bold: true }, "right", pdf.y + 6);
  pdf.textAt("Price", cols.price, { size: 8.5, bold: true }, "right", pdf.y + 6);
  pdf.textAt("Amount", cols.amount, { size: 8.5, bold: true }, "right", pdf.y + 6);
  pdf.space(26);
  for (const line of order.lines) {
    pdf.ensureSpace(40);
    const rowTop = pdf.y;
    const titleLines = pdf.wrap(line.title, cols.qty - cols.item - 40, { size: 9.5, bold: true });
    titleLines.forEach((text, index) =>
      pdf.textAt(text, cols.item, { size: 9.5, bold: true }, "left", rowTop + index * 13),
    );
    const detailTop = rowTop + titleLines.length * 13;
    pdf.textAt(
      `${line.size} · ${line.material}`,
      cols.item,
      { size: 8, color: COLORS.muted },
      "left",
      detailTop,
    );
    pdf.textAt(String(line.quantity), cols.qty, { size: 9.5 }, "right", rowTop);
    pdf.textAt(rupees(line.unitPrice), cols.price, { size: 9.5 }, "right", rowTop);
    pdf.textAt(rupees(line.unitPrice * line.quantity), cols.amount, { size: 9.5 }, "right", rowTop);
    pdf.y = detailTop + 18;
    pdf.rule();
    pdf.space(8);
  }

  const totals: [string, string, boolean][] = [
    ["Subtotal", rupees(order.subtotal), false],
    ["Shipping", order.shippingCharge === 0 ? "Free" : rupees(order.shippingCharge), false],
    ...(order.discount > 0
      ? ([[`Coupon ${order.couponCode ?? ""}`.trim(), `- ${rupees(order.discount)}`, false]] as [
          string,
          string,
          boolean,
        ][])
      : []),
    ["Total", rupees(order.total), true],
  ];
  for (const [label, value, strong] of totals) {
    pdf.ensureSpace(18);
    pdf.textAt(label, cols.price, { size: strong ? 11 : 9.5, bold: strong }, "right");
    pdf.textAt(
      value,
      cols.amount,
      { size: strong ? 11 : 9.5, bold: strong, color: strong ? COLORS.maroon : COLORS.ink },
      "right",
    );
    pdf.space(strong ? 20 : 15);
  }
  pdf.space(6);
  pdf.paragraph("GST not applicable.", { style: { size: 8.5, color: COLORS.muted } });
  const paid =
    order.paymentStatus === "PAID"
      ? "Paid online"
      : order.paymentStatus === "REFUNDED"
        ? "Refunded"
        : `Payment ${order.paymentStatus.toLowerCase()}`;
  pdf.paragraph(
    `${paid}${order.paymentReference ? ` (Razorpay ${order.paymentReference})` : ""}.`,
    {
      style: { size: 8.5, color: COLORS.muted },
      gap: 18,
    },
  );
  pdf.paragraph(`Thank you for supporting handmade art. — ${shop.name}`, {
    style: { size: 10, serif: true, color: COLORS.maroon },
  });
  return pdf.save();
}

export async function packingSlipPdf(order: DocumentOrder, shop: ShopInfo): Promise<Uint8Array> {
  const pdf = await PdfWriter.create({ title: `Packing slip ${order.orderNumber}` });
  await header(pdf, shop, "Packing slip", [
    `Order ${order.orderNumber}`,
    `Date ${formatDateIST(order.date)}`,
  ]);

  pdf.textAt("SHIP TO", MARGIN, { size: 8, bold: true, color: COLORS.muted });
  pdf.space(14);
  for (const line of addressLines(order.address)) {
    pdf.paragraph(line, { style: { size: 13, bold: line === order.address.fullName } });
  }
  pdf.space(12);
  if (order.courierName || order.trackingNumber) {
    pdf.paragraph(
      `Courier: ${order.courierName ?? "-"}    Tracking: ${order.trackingNumber ?? "-"}`,
      {
        style: { size: 10 },
        gap: 10,
      },
    );
  }
  pdf.rule();
  pdf.space(12);
  pdf.textAt("IN THIS PARCEL", MARGIN, { size: 8, bold: true, color: COLORS.muted });
  pdf.space(16);
  for (const line of order.lines) {
    pdf.ensureSpace(36);
    pdf.textAt(`${line.quantity} ×`, MARGIN, { size: 11, bold: true });
    pdf.paragraph(line.title, {
      x: MARGIN + 30,
      width: pdf.contentWidth - 30,
      style: { size: 11, bold: true },
    });
    pdf.paragraph(`${line.size} · ${line.material}`, {
      x: MARGIN + 30,
      width: pdf.contentWidth - 30,
      style: { size: 9, color: COLORS.muted },
      gap: 8,
    });
  }
  pdf.space(10);
  pdf.band(30, [0.99, 0.94, 0.9]);
  pdf.textAt(
    "FRAGILE · HANDMADE ARTWORK · KEEP FLAT · DO NOT BEND",
    MARGIN + pdf.contentWidth / 2,
    { size: 10, bold: true, color: COLORS.maroon },
    "center",
    pdf.y + 10,
  );
  pdf.space(44);
  pdf.paragraph(
    `From: ${shop.name}${shop.city ? `, ${shop.city}` : ""}${shop.phone ? ` · ${shop.phone}` : ""}`,
    {
      style: { size: 9, color: COLORS.muted },
    },
  );
  return pdf.save();
}

export interface CertificateData {
  certificateNumber: string;
  title: string;
  size: string;
  material: string;
  image: string | null;
  orderNumber: string | null;
  date: Date;
  buyerName: string | null;
  artistNames: string;
  signatureUrl: string | null;
  footerText: string;
  sample?: boolean;
}

export async function certificatePdf(data: CertificateData, shop: ShopInfo): Promise<Uint8Array> {
  const pdf = await PdfWriter.create({
    title: `Certificate ${data.certificateNumber}`,
    landscape: true,
  });
  const { width, height } = pdf.pageSize;
  const page = pdf.page;

  // Cream page with a maroon outer border and a thin gold inner border.
  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 0.99, 0.97) });
  page.drawRectangle({
    x: 18,
    y: 18,
    width: width - 36,
    height: height - 36,
    borderColor: rgb(...COLORS.maroon),
    borderWidth: 3,
  });
  page.drawRectangle({
    x: 26,
    y: 26,
    width: width - 52,
    height: height - 52,
    borderColor: rgb(...COLORS.gold),
    borderWidth: 0.8,
  });

  const center = width / 2;
  pdf.y = 46;
  const logo = await loadImage(pdf.doc, shop.logoUrl);
  if (logo) {
    const size = pdf.image(logo, center - 30, pdf.y, 60, 60);
    pdf.y += size.height + 8;
  }
  pdf.textAt(shop.name, center, { size: 13, serif: true, color: COLORS.gold }, "center");
  pdf.space(22);
  pdf.textAt(
    "Certificate of Authenticity",
    center,
    { size: 28, serif: true, color: COLORS.maroon },
    "center",
  );
  pdf.space(58);
  if (data.sample) {
    pdf.textAt(
      "SAMPLE — NOT VALID",
      center,
      { size: 10, bold: true, color: [0.75, 0.2, 0.2] },
      "center",
    );
    pdf.space(16);
  }

  // Painting photo on the left, details on the right.
  const top = pdf.y;
  const left = 70;
  const image = await loadImage(pdf.doc, data.image);
  let textX = left;
  if (image) {
    const size = pdf.image(image, left, top, 210, 210);
    page.drawRectangle({
      x: left - 4,
      y: height - top - size.height - 4,
      width: size.width + 8,
      height: size.height + 8,
      borderColor: rgb(...COLORS.gold),
      borderWidth: 0.8,
    });
    textX = left + size.width + 34;
  }
  const textWidth = width - textX - 70;
  pdf.y = top;
  pdf.paragraph("This certifies that the painting", {
    x: textX,
    width: textWidth,
    style: { size: 10, color: COLORS.muted },
  });
  pdf.paragraph(data.title, {
    x: textX,
    width: textWidth,
    style: { size: 18, serif: true, color: COLORS.ink },
    gap: 6,
  });
  pdf.paragraph(`is an original, hand-made work by ${data.artistNames}.`, {
    x: textX,
    width: textWidth,
    style: { size: 10.5 },
    gap: 12,
  });
  const facts: [string, string][] = [
    ["Size", data.size],
    ["Material", data.material],
    ["Certificate no.", data.certificateNumber],
    ...(data.orderNumber ? ([["Order", data.orderNumber]] as [string, string][]) : []),
    ...(data.buyerName ? ([["Made for", data.buyerName]] as [string, string][]) : []),
    ["Date", formatDateIST(data.date)],
  ];
  for (const [label, value] of facts) {
    pdf.textAt(label, textX, { size: 9, color: COLORS.muted });
    pdf.paragraph(value, {
      x: textX + 92,
      width: textWidth - 92,
      style: { size: 10, bold: label === "Certificate no." },
    });
    pdf.space(2);
  }

  // Signature and footer at the bottom.
  const signatureTop = height - 150;
  const signature = await loadImage(pdf.doc, data.signatureUrl);
  const signX = width - 250;
  if (signature) pdf.image(signature, signX, signatureTop, 170, 54);
  page.drawLine({
    start: { x: signX, y: height - signatureTop - 60 },
    end: { x: signX + 170, y: height - signatureTop - 60 },
    thickness: 0.6,
    color: rgb(...COLORS.muted),
  });
  pdf.textAt(data.artistNames, signX + 85, { size: 9.5 }, "center", signatureTop + 66);
  pdf.textAt(
    "Artist signature",
    signX + 85,
    { size: 8, color: COLORS.muted },
    "center",
    signatureTop + 80,
  );

  pdf.y = signatureTop + 50;
  pdf.paragraph(data.footerText, { x: 70, width: 360, style: { size: 8.5, color: COLORS.muted } });
  pdf.paragraph(shop.website, { x: 70, width: 360, style: { size: 8.5, color: COLORS.gold } });
  return pdf.save();
}
