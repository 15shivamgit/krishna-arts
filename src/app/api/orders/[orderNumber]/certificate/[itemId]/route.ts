import { userRoute } from "@/lib/api-route";
import { ownedOrderId } from "@/services/customer-orders";
import { orderCertificate, pdfResponse } from "@/services/documents";

export const runtime = "nodejs";

// GET /api/orders/[orderNumber]/certificate/[itemId]: certificate of authenticity for one painting
// of the customer's own order, available once the order is delivered.
export const GET = userRoute<{ orderNumber: string; itemId: string }>(async ({ user, params }) =>
  pdfResponse(
    await orderCertificate(await ownedOrderId(user.id, params.orderNumber), params.itemId),
    false,
  ),
);
