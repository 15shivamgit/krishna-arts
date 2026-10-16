import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { createUploadSignature } from "@/lib/cloudinary";

// Signed parameters for a direct browser upload to Cloudinary. The API secret stays on the
// server. 503 (SERVICE_UNAVAILABLE) when CLOUDINARY_* is not configured.
export const POST = adminRoute(async () => ok(createUploadSignature()));
