import { revalidateDashboard } from "@/lib/cache";
import { sendEmail, templateContext } from "@/lib/email";
import { build } from "@/lib/email/templates";
import { getPrisma } from "@/lib/prisma";
import type { ContactInput } from "@/lib/validations/contact";
import { readAllSettings } from "@/services/settings";

// Contact form messages go to Admin > Messages and, when set, to the alert emails in Settings >
// Notifications. A failed email never fails the request: the message is already saved.

export async function submitContactMessage(input: ContactInput): Promise<void> {
  // A filled honeypot means a bot: pretend success, store nothing.
  if (input.website) return;

  await getPrisma().contactMessage.create({
    data: { name: input.name, email: input.email, phone: input.phone, message: input.message },
  });
  revalidateDashboard();

  const recipients = (await readAllSettings())["notify.adminEmails"];
  const ctx = templateContext();
  for (const to of recipients) {
    const email = build(to, `New message from ${input.name}`, {
      siteName: ctx.siteName,
      heading: "New message from the website",
      paragraphs: [
        `${input.name} (${input.email}${input.phone ? `, ${input.phone}` : ""}) wrote:`,
        input.message,
      ],
      action: { label: "Open messages", url: `${ctx.siteUrl}/admin/messages` },
    });
    await sendEmail({ ...email, replyTo: input.email });
  }
}
