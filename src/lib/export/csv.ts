import { cellText, type ExportTable } from "@/lib/export/table";

// UTF-8 with a BOM so Excel shows rupee signs and Indian names correctly. Text cells that start
// with = + - @ get a leading single quote so a spreadsheet never runs them as a formula.

function guard(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function escape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCsv(table: ExportTable): Uint8Array {
  const lines: string[] = [];
  lines.push(table.columns.map((c) => escape(c.header)).join(","));
  for (const row of table.rows) {
    lines.push(
      row
        .map((cell, index) => {
          const column = table.columns[index];
          if (!column) return "";
          const text = cellText(cell, column);
          return escape(typeof cell === "number" ? text : guard(text));
        })
        .join(","),
    );
  }
  return new TextEncoder().encode(`﻿${lines.join("\r\n")}\r\n`);
}
