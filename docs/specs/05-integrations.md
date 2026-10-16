# Integrations

## Razorpay
- Create order on server -> open Razorpay checkout on client -> verify signature on server -> mark paid.
- Webhook for `payment.captured` and `payment.failed` as a backup, verified with RAZORPAY_WEBHOOK_SECRET.
- Enable international payments in the Razorpay dashboard (needs Razorpay approval; apply early).
- Use test keys until launch. Razorpay reviews the website before activating live keys: Contact, About, policy pages and real prices must be visible.
- Refunds are done by hand in the Razorpay dashboard in v1; admin then marks the order Cancelled and payment Refunded.

## Cloudinary
Signed direct uploads from the browser (no SDK; the server signs folder and formats, Kratavo ADR-026). Folders: `krishna-arts/paintings`, `krishna-arts/content`, `krishna-arts/custom-requests`. Store URL and publicId in MySQL. Limit: JPG/PNG/WebP, max 5 MB. Delivered through `next/image` so phones get small files. Without keys the admin uploader shows a paste-URL field.

## WhatsApp
Use `https://wa.me/<number>?text=<encoded message>` links. Number is stored in settings. Example message: "Namaste, I am interested in <painting title> (<link>)".

## Email (Resend or Brevo)
Sent through the provider's HTTP API (`src/lib/email`, from Kratavo); in development emails are printed in the terminal. Admin alerts go to the `notify.adminEmails` setting.
| Email | To | When |
|---|---|---|
| Order confirmation | customer | payment verified |
| New order alert | admins | payment verified |
| Status update (packed, shipped with tracking, delivered) | customer | admin changes status |
| Password reset | customer | forgot password |
| Custom request received | admins | customer submits |
| Quote ready | customer | admin sends quote |
| Payment received for custom order | customer + admins | advance/balance paid |
| Custom quote declined | admins | customer declines |
Emails are bilingual-light: English text with the brand name, simple HTML, no images needed. A failed email must never fail the request; log it instead.

## PDFs (pdf-lib)
Generated on demand from stored snapshots. Invoice and packing slip are English. The certificate embeds Noto Sans + Noto Sans Devanagari so ₹ and Hindi names print.
- Invoice: order number, date, customer, items, shipping, total, "GST not applicable".
- Packing slip: address, items, order number (no prices).
- Certificate of authenticity: painting title, image, size, material, artists' names, signature image, certificate number, order date. Available after Delivered.

## Tax
No GST fields in v1.

## Courier
Manual in v1: admin enters courier name and tracking number. Automatic courier APIs (Shiprocket etc.) are in PARKING-LOT.md.
