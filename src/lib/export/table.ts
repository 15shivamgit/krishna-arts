// A format-neutral table: the services build one, and the csv / xlsx / pdf writers render it.
// Money cells hold integer paise (like the database) and are converted at the edge here.

export type ExportCell = string | number | null;

export interface ExportColumn {
  header: string;
  /** "money" cells are integer paise; "number" cells are plain numbers; everything else is text. */
  kind?: "text" | "number" | "money";
  /** Rough width in characters for xlsx; derived from the content when omitted. */
  width?: number;
  /** Set to false to leave the column out of the PDF (csv and xlsx always carry every column). */
  pdf?: boolean;
}

export interface ExportTable {
  title: string;
  /** Applied filters and notes, shown under the title in the PDF. */
  subtitle: string;
  columns: ExportColumn[];
  rows: ExportCell[][];
}

export const EXPORT_FORMATS = ["csv", "xlsx", "pdf"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export function rupeesPlain(paise: number): string {
  return (paise / 100).toFixed(2);
}

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "1,299.00" for the PDF. */
export function rupeesGrouped(paise: number): string {
  return inr.format(paise / 100);
}

/** Display text for one cell, used by csv and pdf (xlsx keeps numbers numeric). */
export function cellText(cell: ExportCell, column: ExportColumn, grouped = false): string {
  if (cell === null || cell === "") return "";
  if (typeof cell === "number") {
    if (column.kind === "money") return grouped ? rupeesGrouped(cell) : rupeesPlain(cell);
    return String(cell);
  }
  return cell;
}

const IST: Intl.DateTimeFormatOptions = {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
};

/** "2026-10-13 21:49" in IST; "" for a missing date. */
export function formatIst(date: Date | null | undefined): string {
  if (!date) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", IST).formatToParts(date).map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

export function yesNo(value: boolean): string {
  return value ? "Yes" : "No";
}
