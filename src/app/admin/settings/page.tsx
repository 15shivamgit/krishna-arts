import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { SettingsManager, type IntegrationStatus } from "@/components/admin/settings-manager";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { getEnv } from "@/lib/env";
import { listPaintingChoices } from "@/services/paintings";
import { readAllSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Settings" };

function integrations(): IntegrationStatus[] {
  const env = getEnv();
  const email = env.EMAIL_PROVIDER;
  return [
    {
      name: "Online payments (Razorpay)",
      configured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
      detail: env.RAZORPAY_KEY_ID?.startsWith("rzp_live_")
        ? "Live keys: real payments."
        : env.RAZORPAY_KEY_ID
          ? "Test keys: no real money moves."
          : "Customers cannot pay online until the Razorpay keys are added.",
    },
    {
      name: "Photo upload (Cloudinary)",
      configured: isCloudinaryConfigured(),
      detail: isCloudinaryConfigured()
        ? "Photos upload from your phone or computer."
        : "Paste image links until the Cloudinary keys are added.",
    },
    {
      name: "Email",
      configured: Boolean(email),
      detail: email
        ? `Sent through ${email === "resend" ? "Resend" : "Brevo"}.`
        : "Emails are only printed in the server log (fine for testing, not for the live site).",
    },
  ];
}

export default async function AdminSettingsPage() {
  const [settings, paintingChoices] = await Promise.all([readAllSettings(), listPaintingChoices()]);
  return (
    <>
      <PageHeader
        title="Settings"
        description="Shop details, shipping charges, texts and policies. Each tab has its own Save button."
      />
      <SettingsManager
        settings={settings}
        integrations={integrations()}
        cloudinaryConfigured={isCloudinaryConfigured()}
        paintingChoices={paintingChoices}
      />
    </>
  );
}
