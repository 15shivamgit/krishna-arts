import type { AllSettings } from "@/services/settings";

// Shipping zones (01-requirements.md, Shipping): one flat charge per order, by where it goes.
// Bihar (India), the rest of India, or international. Charges and the international switch and
// country list come from Admin > Settings > Shipping.

export type ShippingZone = "BIHAR" | "REST_OF_INDIA" | "INTERNATIONAL";

export function zoneFor(country: string, state: string): ShippingZone {
  if (country.toUpperCase() !== "IN") return "INTERNATIONAL";
  return state.trim().toLowerCase() === "bihar" ? "BIHAR" : "REST_OF_INDIA";
}

export function shippingCharge(
  settings: Pick<AllSettings, "shipping.bihar" | "shipping.restOfIndia" | "shipping.international">,
  zone: ShippingZone,
): number {
  if (zone === "BIHAR") return settings["shipping.bihar"];
  if (zone === "REST_OF_INDIA") return settings["shipping.restOfIndia"];
  return settings["shipping.international"];
}

/** Null when we deliver to the country, otherwise why not (for a clear message). */
export function shippingBlock(
  settings: Pick<AllSettings, "shipping.internationalEnabled" | "shipping.countries">,
  country: string,
): "international-off" | "country-not-served" | null {
  if (country.toUpperCase() === "IN") return null;
  if (!settings["shipping.internationalEnabled"]) return "international-off";
  const list = settings["shipping.countries"];
  if (list.length > 0 && !list.includes(country.toUpperCase())) return "country-not-served";
  return null;
}

/** "From ₹X" on the cart: the lowest charge a buyer could get. */
export function lowestShipping(
  settings: Pick<AllSettings, "shipping.bihar" | "shipping.restOfIndia">,
): number {
  return Math.min(settings["shipping.bihar"], settings["shipping.restOfIndia"]);
}
