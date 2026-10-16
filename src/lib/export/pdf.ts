import { rgb } from "pdf-lib";
import { cellText, formatIst, type ExportTable } from "@/lib/export/table";
import { COLORS, MARGIN, PdfWriter } from "@/lib/pdf/pdf-kit";

// A landscape A4 table (from Kratavo), drawn with the Noto fonts so ₹ and Hindi names print.
// Cells are cut with "..." instead of wrapped (one record per line); csv and xlsx carry the full text.

const FONT_SIZE = 7.5;
const ROW_HEIGHT = 15;
const HEADER_HEIGHT = 18;
const CELL_PAD = 3;

export async function toPdf(full: ExportTable, shopName = "Krishna Arts"): Promise<Uint8Array> {
  const keep = full.columns.flatMap((column, index) => (column.pdf === false ? [] : [index]));
  const table: ExportTable = {
    ...full,
    columns: keep.map((index) => full.columns[index] as ExportTable["columns"][number]),
    rows: full.rows.map((row) => keep.map((index) => row[index] ?? null)),
  };
  const pdf = await PdfWriter.create({ title: `${shopName} - ${table.title}`, landscape: true });
  const style = { size: FONT_SIZE };
  const bold = { size: FONT_SIZE, bold: true };

  const fit = (text: string, width: number, s = style): string => {
    const clean = text.replace(/[\r\n\t]+/g, " ");
    if (pdf.width(clean, s) <= width) return clean;
    let end = clean.length;
    while (end > 1 && pdf.width(`${clean.slice(0, end)}...`, s) > width) end -= 1;
    return `${clean.slice(0, end)}...`;
  };

  const available = pdf.contentWidth;
  const natural = table.columns.map((column, index) => {
    let widest = pdf.width(column.header, bold);
    for (const row of table.rows.slice(0, 300)) {
      widest = Math.max(widest, pdf.width(cellText(row[index] ?? null, column, true), style));
    }
    return Math.min(widest, 170) + CELL_PAD * 2;
  });
  const total = natural.reduce((sum, w) => sum + w, 0);
  const scale = total > available ? available / total : 1;
  const widths = natural.map((w) => w * scale);
  const rightAligned = table.columns.map((c) => c.kind === "money" || c.kind === "number");
  const pageHeight = pdf.pageSize.height;

  const drawHeader = (first: boolean) => {
    if (!first) pdf.addPage();
    if (first) {
      pdf.textAt(`${shopName} - ${table.title}`, MARGIN, {
        size: 14,
        bold: true,
        color: COLORS.maroon,
      });
      pdf.space(20);
      const rows = `${table.rows.length} row${table.rows.length === 1 ? "" : "s"}`;
      pdf.textAt(
        fit(`${table.subtitle}  |  ${rows}  |  Generated ${formatIst(new Date())} IST`, available),
        MARGIN,
        {
          size: FONT_SIZE,
          color: COLORS.muted,
        },
      );
      pdf.space(18);
    }
    pdf.band(HEADER_HEIGHT);
    let x = MARGIN;
    table.columns.forEach((column, index) => {
      const width = widths[index] ?? 40;
      const text = fit(column.header, width - CELL_PAD * 2, bold);
      pdf.textAt(
        text,
        rightAligned[index] ? x + width - CELL_PAD : x + CELL_PAD,
        bold,
        rightAligned[index] ? "right" : "left",
        pdf.y + 5,
      );
      x += width;
    });
    pdf.space(HEADER_HEIGHT);
  };

  drawHeader(true);
  table.rows.forEach((row, rowIndex) => {
    if (pdf.y + ROW_HEIGHT > pageHeight - MARGIN - 10) drawHeader(false);
    if (rowIndex % 2 === 1) {
      pdf.page.drawRectangle({
        x: MARGIN,
        y: pageHeight - pdf.y - ROW_HEIGHT,
        width: available,
        height: ROW_HEIGHT,
        color: rgb(0.99, 0.97, 0.94),
      });
    }
    let x = MARGIN;
    table.columns.forEach((column, index) => {
      const width = widths[index] ?? 40;
      const text = fit(cellText(row[index] ?? null, column, true), width - CELL_PAD * 2);
      pdf.textAt(
        text,
        rightAligned[index] ? x + width - CELL_PAD : x + CELL_PAD,
        style,
        rightAligned[index] ? "right" : "left",
        pdf.y + 3.5,
      );
      x += width;
    });
    pdf.space(ROW_HEIGHT);
  });

  if (table.rows.length === 0) {
    pdf.space(8);
    pdf.textAt("No records match these filters.", MARGIN, { size: 9, color: COLORS.muted });
  }

  const pages = pdf.doc.getPages();
  pages.forEach((page, index) => {
    pdf.page = page;
    pdf.textAt(
      `Page ${index + 1} of ${pages.length}`,
      pdf.pageSize.width - MARGIN,
      { size: 7, color: COLORS.muted },
      "right",
      pageHeight - 22,
    );
  });
  return pdf.save();
}
