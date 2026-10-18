"use client";

import { useTranslations } from "next-intl";
import { formatINR } from "@/lib/money";
import { priceRangeLabel, type PriceRange } from "@/lib/price-ranges";

/** "Under ₹10,000", "₹10,000 – ₹25,000", "Above ₹1,00,000" for the Shop menu and the drawer. */
export function usePriceRangeText(): (range: PriceRange) => string {
  const t = useTranslations("nav");
  return (range) => {
    const label = priceRangeLabel(range);
    if (label.kind === "under") return t("priceUnder", { amount: formatINR(label.amount) });
    if (label.kind === "above") return t("priceAbove", { amount: formatINR(label.amount) });
    return t("priceBetween", { from: formatINR(label.from), to: formatINR(label.to) });
  };
}
