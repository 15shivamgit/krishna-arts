import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { embedFonts, scriptRuns, type FontSet } from "@/lib/pdf/fonts";

// A small layout helper over pdf-lib (from Kratavo): text, wrapped text, rules, bands and page
// breaks on A4. Unlike Kratavo it embeds Noto fonts, so ₹ and Hindi print; each string is drawn
// in runs, Latin with Noto Sans and Devanagari with Noto Sans Devanagari.

export const A4 = { width: 595.28, height: 841.89 } as const;
export const MARGIN = 40;

export type Rgb = [number, number, number];
export const COLORS = {
  ink: [0.17, 0.11, 0.09] as Rgb,
  muted: [0.42, 0.35, 0.3] as Rgb,
  maroon: [0.478, 0.122, 0.169] as Rgb,
  gold: [0.561, 0.408, 0.031] as Rgb,
  line: [0.86, 0.82, 0.74] as Rgb,
  band: [0.98, 0.96, 0.91] as Rgb,
};

export interface TextStyle {
  size?: number;
  bold?: boolean;
  /** Noto Serif Bold for headings (certificate). */
  serif?: boolean;
  color?: Rgb;
}

export class PdfWriter {
  readonly doc: PDFDocument;
  readonly fonts: FontSet;
  page!: PDFPage;
  /** Distance from the top edge of the page to the next line. */
  y = MARGIN;
  private footer: string | null;
  readonly pageSize: { width: number; height: number };

  private constructor(
    doc: PDFDocument,
    fonts: FontSet,
    footer: string | null,
    pageSize: { width: number; height: number },
  ) {
    this.doc = doc;
    this.fonts = fonts;
    this.footer = footer;
    this.pageSize = pageSize;
  }

  static async create(options: {
    title: string;
    footer?: string;
    landscape?: boolean;
  }): Promise<PdfWriter> {
    const doc = await PDFDocument.create();
    doc.setTitle(options.title);
    doc.setCreator("Krishna Arts");
    doc.setProducer("Krishna Arts");
    const fonts = await embedFonts(doc);
    const size = options.landscape ? { width: A4.height, height: A4.width } : A4;
    const writer = new PdfWriter(doc, fonts, options.footer ?? null, size);
    writer.addPage();
    return writer;
  }

  get contentWidth(): number {
    return this.pageSize.width - MARGIN * 2;
  }

  addPage(): void {
    this.page = this.doc.addPage([this.pageSize.width, this.pageSize.height]);
    this.y = MARGIN;
    if (this.footer) {
      this.textAt(
        this.footer,
        MARGIN,
        { size: 7, color: COLORS.muted },
        "left",
        this.pageSize.height - 24,
      );
    }
  }

  /** Starts a new page when fewer than `needed` points remain above the footer. */
  ensureSpace(needed: number): void {
    if (this.y + needed > this.pageSize.height - MARGIN - 14) this.addPage();
  }

  private fontFor(devanagari: boolean, style: TextStyle): PDFFont {
    if (devanagari)
      return style.bold || style.serif ? this.fonts.devanagariBold : this.fonts.devanagari;
    if (style.serif) return this.fonts.serifBold;
    return style.bold ? this.fonts.bold : this.fonts.regular;
  }

  /** Characters no font can draw (emoji, other scripts) become "?" instead of failing the PDF. */
  private clean(text: string, devanagari: boolean, style: TextStyle): string {
    const font = this.fontFor(devanagari, style);
    const supported = new Set(font.getCharacterSet());
    let out = "";
    for (const char of text) out += supported.has(char.codePointAt(0) ?? 63) ? char : "?";
    return out;
  }

  width(text: string, style: TextStyle = {}): number {
    const size = style.size ?? 9;
    return scriptRuns(text.replace(/[\r\n\t]+/g, " ")).reduce((sum, run) => {
      const font = this.fontFor(run.devanagari, style);
      return sum + font.widthOfTextAtSize(this.clean(run.text, run.devanagari, style), size);
    }, 0);
  }

  /** One line at an absolute x on the current line (does not advance y). */
  textAt(
    text: string,
    x: number,
    style: TextStyle = {},
    align: "left" | "right" | "center" = "left",
    top: number = this.y,
  ): void {
    const size = style.size ?? 9;
    const content = text.replace(/[\r\n\t]+/g, " ");
    const total = this.width(content, style);
    let cursor = align === "right" ? x - total : align === "center" ? x - total / 2 : x;
    const [r, g, b] = style.color ?? COLORS.ink;
    for (const run of scriptRuns(content)) {
      const font = this.fontFor(run.devanagari, style);
      const piece = this.clean(run.text, run.devanagari, style);
      this.page.drawText(piece, {
        x: cursor,
        y: this.pageSize.height - top - size,
        size,
        font,
        color: rgb(r, g, b),
      });
      cursor += font.widthOfTextAtSize(piece, size);
    }
  }

  /** Splits text into lines that fit `maxWidth`. Very long words are cut. */
  wrap(text: string, maxWidth: number, style: TextStyle = {}): string[] {
    const lines: string[] = [];
    for (const paragraph of text.split(/\r?\n/)) {
      let current = "";
      for (const word of paragraph.split(" ")) {
        let piece = word;
        while (this.width(piece, style) > maxWidth && piece.length > 1) {
          let cut = piece.length - 1;
          while (cut > 1 && this.width(piece.slice(0, cut), style) > maxWidth) cut -= 1;
          if (current) {
            lines.push(current);
            current = "";
          }
          lines.push(piece.slice(0, cut));
          piece = piece.slice(cut);
        }
        const candidate = current ? `${current} ${piece}` : piece;
        if (current && this.width(candidate, style) > maxWidth) {
          lines.push(current);
          current = piece;
        } else {
          current = candidate;
        }
      }
      lines.push(current);
    }
    return lines.length > 0 ? lines : [""];
  }

  /** A wrapped paragraph that moves down the page. Returns the number of lines used. */
  paragraph(
    text: string,
    options: {
      x?: number;
      width?: number;
      style?: TextStyle;
      gap?: number;
      align?: "left" | "center";
    } = {},
  ): number {
    const style = options.style ?? {};
    const size = style.size ?? 9;
    const lineHeight = size * 1.45;
    const width = options.width ?? this.contentWidth;
    const lines = this.wrap(text, width, style);
    for (const line of lines) {
      this.ensureSpace(lineHeight);
      if (options.align === "center") {
        this.textAt(line, (options.x ?? MARGIN) + width / 2, style, "center");
      } else {
        this.textAt(line, options.x ?? MARGIN, style);
      }
      this.y += lineHeight;
    }
    this.y += options.gap ?? 0;
    return lines.length;
  }

  space(points: number): void {
    this.y += points;
  }

  rule(options: { color?: Rgb; thickness?: number; x?: number; width?: number } = {}): void {
    const [r, g, b] = options.color ?? COLORS.line;
    const x = options.x ?? MARGIN;
    this.page.drawLine({
      start: { x, y: this.pageSize.height - this.y },
      end: { x: x + (options.width ?? this.contentWidth), y: this.pageSize.height - this.y },
      thickness: options.thickness ?? 0.6,
      color: rgb(r, g, b),
    });
  }

  /** Light filled band behind a table header or a total line. */
  band(height: number, color: Rgb = COLORS.band): void {
    const [r, g, b] = color;
    this.page.drawRectangle({
      x: MARGIN,
      y: this.pageSize.height - this.y - height,
      width: this.contentWidth,
      height,
      color: rgb(r, g, b),
    });
  }

  /** Draws an image inside a box (keeps the aspect ratio), top-left at (x, y from top). */
  image(
    image: PDFImage,
    x: number,
    top: number,
    maxWidth: number,
    maxHeight: number,
  ): { width: number; height: number } {
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
    const width = image.width * scale;
    const height = image.height * scale;
    this.page.drawImage(image, { x, y: this.pageSize.height - top - height, width, height });
    return { width, height };
  }

  async save(): Promise<Uint8Array> {
    return this.doc.save();
  }
}

const rupeeFormat = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "₹1,299.00" (two decimals always, as invoices show). */
export function rupees(paise: number): string {
  return `₹${rupeeFormat.format(paise / 100)}`;
}

export function formatDateIST(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Loads a JPG or PNG for a PDF from a site path (/placeholders/...) or an https URL. Cloudinary
 * URLs are asked for as JPG so WebP/AVIF uploads still work. Returns null on any failure: a
 * missing picture never stops an invoice or certificate.
 */
export async function loadImage(
  doc: PDFDocument,
  url: string | null | undefined,
): Promise<PDFImage | null> {
  if (!url) return null;
  try {
    let bytes: Uint8Array;
    if (url.startsWith("/")) {
      const { readFile } = await import("node:fs/promises");
      const path = await import("node:path");
      const local = path.join(
        process.cwd(),
        "public",
        path.normalize(url).replace(/^([/\\])+/, ""),
      );
      if (!local.startsWith(path.join(process.cwd(), "public"))) return null;
      bytes = await readFile(local);
    } else if (/^https:\/\//.test(url)) {
      const target = url.includes("res.cloudinary.com/")
        ? url.replace("/upload/", "/upload/f_jpg,w_1200/")
        : url;
      const response = await fetch(target, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return null;
      bytes = new Uint8Array(await response.arrayBuffer());
    } else {
      return null;
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return await doc.embedJpg(bytes);
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes);
    // WebP/AVIF from disk: convert with sharp (already installed for image work).
    const sharp = (await import("sharp")).default;
    return await doc.embedPng(await sharp(bytes).png().toBuffer());
  } catch {
    return null;
  }
}
