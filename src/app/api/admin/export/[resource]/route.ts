import { adminRoute } from "@/lib/admin-route";
import { AppError } from "@/lib/errors";
import { toCsv } from "@/lib/export/csv";
import { toPdf } from "@/lib/export/pdf";
import { EXPORT_FORMATS, type ExportFormat } from "@/lib/export/table";
import { toXlsx } from "@/lib/export/xlsx";
import { searchParamsToObject } from "@/lib/pagination";
import { buildExportTable, EXPORT_RESOURCES, type ExportResource } from "@/services/exports";

export const runtime = "nodejs";

const CONTENT_TYPES: Record<ExportFormat, string> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

// GET /api/admin/export/{resource}?format=csv|xlsx|pdf&<same filters as the list screen>
// Personal data: ADMIN only and never cached.
export const GET = adminRoute<{ resource: string }>(async ({ params, searchParams }) => {
  const resource = EXPORT_RESOURCES.find((value) => value === params.resource) as
    ExportResource | undefined;
  if (!resource) throw new AppError("NOT_FOUND", "Unknown export.");

  const { format: rawFormat, ...filters } = searchParamsToObject(searchParams);
  const format = EXPORT_FORMATS.find((value) => value === (rawFormat ?? "csv"));
  if (!format) throw new AppError("VALIDATION_ERROR", "Choose csv, xlsx or pdf.");

  const table = await buildExportTable(resource, filters);
  const bytes =
    format === "csv" ? toCsv(table) : format === "xlsx" ? toXlsx(table) : await toPdf(table);

  const day = new Date().toISOString().slice(0, 10);
  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: {
      "content-type": CONTENT_TYPES[format],
      "content-disposition": `attachment; filename="krishna-arts-${resource}-${day}.${format}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
});
