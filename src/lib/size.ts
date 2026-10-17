// Painting sizes are stored in cm and shown in cm and inches (DECISIONS.md, 09-design.md).

const CM_PER_INCH = 2.54;

export type SizeBucket = "small" | "medium" | "large";

/** Size filter buckets by the longer side: small <= 40 cm, medium 41-75 cm, large > 75 cm. */
export const SIZE_BUCKETS: Record<SizeBucket, { minCm: number; maxCm: number | null }> = {
  small: { minCm: 0, maxCm: 40 },
  medium: { minCm: 40.1, maxCm: 75 },
  large: { minCm: 75.1, maxCm: null },
};

function trim(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}

/** Nearest half inch, which is how framers and buyers talk about sizes. */
export function cmToInches(cm: number): number {
  return Math.round((cm / CM_PER_INCH) * 2) / 2;
}

/** "45 × 60 cm (18 × 24 in)" — width first, as on the painting page and in order snapshots. */
export function formatSize(widthCm: number, heightCm: number): string {
  const cm = `${trim(widthCm)} × ${trim(heightCm)} cm`;
  const inches = `${trim(cmToInches(widthCm))} × ${trim(cmToInches(heightCm))} in`;
  return `${cm} (${inches})`;
}

export function sizeBucket(widthCm: number, heightCm: number): SizeBucket {
  const longer = Math.max(widthCm, heightCm);
  if (longer <= 40) return "small";
  if (longer <= 75) return "medium";
  return "large";
}
