import { adminRoute } from "@/lib/admin-route";
import { orderCertificate, pdfResponse } from "@/services/documents";

export const runtime = "nodejs";

export const GET = adminRoute<{ id: string; itemId: string }>(async ({ params }) =>
  pdfResponse(await orderCertificate(params.id, params.itemId)),
);
