import { sendEmail, templateContext } from "@/lib/email";
import { newOrderAlertEmail, orderConfirmationEmail } from "@/lib/email/order-templates";
import { getPrisma } from "@/lib/prisma";
import { readAllSettings } from "@/services/settings";

// After payment (05-integrations.md, Email): a confirmation to the customer and an alert to the
// emails in Settings > Notifications. sendEmail never throws; a failure is only logged.

export async function sendOrderPlacedEmails(orderId: string): Promise<void> {
  const order = await getPrisma().order.findUnique({
    where: { id: orderId },
    include: { user: { select: { name: true, email: true } }, items: true },
  });
  if (!order) return;
  const ctx = templateContext();
  const lines = order.items.map((item) => ({
    title: item.titleSnapshot.replace(/^\[Sample\]\s*/, ""),
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }));
  const a = order.addressSnapshot as {
    fullName: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
  };

  await sendEmail(
    orderConfirmationEmail(ctx, {
      to: order.user.email,
      name: order.user.name,
      orderNumber: order.orderNumber,
      lines,
      shipping: order.shippingCharge,
      discount: order.discount,
      couponCode: order.couponCode,
      total: order.total,
      address: `${a.fullName}, ${a.line1}, ${a.city}, ${a.state} ${a.pincode}`,
      accountUrl: `${ctx.siteUrl}/account/orders/${order.orderNumber}`,
    }),
  );
  for (const to of (await readAllSettings())["notify.adminEmails"]) {
    await sendEmail(
      newOrderAlertEmail(ctx, {
        to,
        orderNumber: order.orderNumber,
        customer: order.user.name,
        total: order.total,
        lines,
        adminUrl: `${ctx.siteUrl}/admin/orders/${order.id}`,
      }),
    );
  }
}
