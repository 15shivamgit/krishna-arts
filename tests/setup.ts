import "dotenv/config";

// Tests must never reach real services, whatever the developer keeps in .env (a configured Resend
// key would send real email; Upstash would share counters with the app; live Razorpay keys must
// not be used). Blank values count as "not configured" (src/lib/env.ts).
for (const key of [
  "EMAIL_PROVIDER",
  "RESEND_API_KEY",
  "BREVO_API_KEY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "EMAIL_REPLY_TO",
  // Image cleanup must never delete real photos from the owners' Cloudinary account.
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
]) {
  process.env[key] = "";
}
