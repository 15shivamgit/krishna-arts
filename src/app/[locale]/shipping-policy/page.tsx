import type { Metadata } from "next";
import { PolicyPage, policyMetadata } from "@/components/storefront/policy-page";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return policyMetadata((await params).locale, "shipping");
}

export default async function Page({ params }: Props) {
  return <PolicyPage locale={(await params).locale} policy="shipping" />;
}
