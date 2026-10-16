import { adminRoute } from "@/lib/admin-route";
import { ok } from "@/lib/api-response";
import { getDashboard } from "@/services/dashboard";

export const GET = adminRoute(async () => ok(await getDashboard()));
