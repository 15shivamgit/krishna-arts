import { userRoute } from "@/lib/api-route";
import { ownedOrderId } from "@/services/customer-orders";
import { orderInvoice, pdfResponse } from "@/services/documents";

export const runtime = "nodejs";

// GET /api/orders/[orderNumber]/invoice: the customer's own paid order as a PDF.
export const GET = userRoute<{ orderNumber: string }>(async ({ user, params }) =>
  pdfResponse(await orderInvoice(await ownedOrderId(user.id, params.orderNumber)), false),
);
