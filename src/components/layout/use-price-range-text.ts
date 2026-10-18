"use client";

import { useTranslations } from "next-intl";
import { priceRangeText, type PriceRange } from "@/lib/price-ranges";

/** "Under ₹10,000", "₹10,000 – ₹25,000", "Above ₹1,00,000" for the Shop menu and the drawer. */
export function usePriceRangeText(): (range: PriceRange) => string {
  const t = useTranslations("nav");
  return (range) => priceRangeText(range, t);
}
