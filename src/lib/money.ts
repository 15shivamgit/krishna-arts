// All money in the app is an integer number of paise (INR x 100). Convert only at the UI edge.

const RUPEES_PATTERN = /^\d+(\.\d{1,2})?$/;

/** Converts admin/user rupee input ("1299", "1299.5") to integer paise without float drift. */
export function toPaise(rupees: string | number): number {
  const text = typeof rupees === "number" ? rupees.toString() : rupees.trim();
  if (!RUPEES_PATTERN.test(text)) {
    throw new RangeError(`Invalid rupee amount: ${text}`);
  }
  const [whole = "0", fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** Integer paise to a plain rupee string for form inputs: 129900 -> "1299", 129950 -> "1299.50". */
export function paiseToInput(paise: number): string {
  assertPaise(paise);
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return rest === 0 ? String(rupees) : `${rupees}.${String(rest).padStart(2, "0")}`;
}

/** Converts integer paise to a rupee number (for display math only, never for storage). */
export function fromPaise(paise: number): number {
  assertPaise(paise);
  return paise / 100;
}

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const inrFraction = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats paise as Indian-grouped rupees, e.g. 129900 -> "₹1,299", 129950 -> "₹1,299.50". */
export function formatINR(paise: number): string {
  assertPaise(paise);
  return paise % 100 === 0 ? inrWhole.format(paise / 100) : inrFraction.format(paise / 100);
}

function assertPaise(value: number): void {
  if (!Number.isInteger(value)) {
    throw new RangeError(`Money must be an integer number of paise, received ${value}`);
  }
}

/** Admin form input ("18,500", "18500.50") to paise, or null when it is not a rupee amount. */
export function rupeesToPaise(value: string): number | null {
  const clean = value.trim().replace(/,/g, "");
  return RUPEES_PATTERN.test(clean) ? toPaise(clean) : null;
}
