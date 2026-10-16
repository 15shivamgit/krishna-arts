import { adminRoute } from "@/lib/admin-route";
import { pdfResponse, sampleCertificate } from "@/services/documents";

export const runtime = "nodejs";

// "Download sample certificate" in Admin > Settings > Certificate.
export const GET = adminRoute(async () => pdfResponse(await sampleCertificate()));
