import { adminRoute } from "@/lib/admin-route";
import { orderInvoice, pdfResponse } from "@/services/documents";

export const runtime = "nodejs";

export const GET = adminRoute<{ id: string }>(async ({ params }) =>
  pdfResponse(await orderInvoice(params.id)),
);
