# Integrations

## Razorpay
- Create order on server -> open Razorpay checkout on client -> verify signature on server -> mark paid.
- Add webhook for payment.captured as a backup.
- Enable international payments in the Razorpay dashboard.
- Use test keys until launch.

## Cloudinary
Upload painting and reference images, store only the URL in MySQL. Limit: JPG/PNG/WebP, max 5 MB.

## WhatsApp
Use `https://wa.me/<number>?text=<encoded message>` links. Number is stored in settings.

## Email (SMTP)
Order confirmation, shipping update, password reset, custom request quote.

## Tax
No GST fields in v1.

## Courier
Manual in v1: admin enters courier name and tracking number. Automatic courier APIs (Shiprocket etc.) are in PARKING-LOT.md.
