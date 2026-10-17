import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Small WebP placeholders for seeded paintings, banners and media until real photos are uploaded
// to Cloudinary. Each is clearly labelled "Sample". Usage: npm run db:placeholders
// Output: public/placeholders/*.webp (committed, ~10-30 KB each).

const OUT = path.join(process.cwd(), "public", "placeholders");

interface Palette {
  name: string;
  bg: string;
  inner: string;
  accent: string;
}

const PALETTES: Palette[] = [
  { name: "navy", bg: "#1e2347", inner: "#2b3266", accent: "#d4a537" },
  { name: "maroon", bg: "#5c1620", inner: "#7a1f2b", accent: "#e0b44f" },
  { name: "green", bg: "#143d2e", inner: "#1d5440", accent: "#d4a537" },
  { name: "red", bg: "#7d1d14", inner: "#a1281b", accent: "#f0c35a" },
  { name: "teal", bg: "#123c45", inner: "#1a5562", accent: "#e0b44f" },
  { name: "plum", bg: "#3b1a3f", inner: "#56275b", accent: "#d4a537" },
];

type Motif = "halo" | "peacock" | "lotus";

function motifSvg(motif: Motif, cx: number, cy: number, accent: string): string {
  if (motif === "halo") {
    return `
      <circle cx="${cx}" cy="${cy - 60}" r="150" fill="none" stroke="${accent}" stroke-width="10" opacity="0.9"/>
      <circle cx="${cx}" cy="${cy - 60}" r="118" fill="${accent}" opacity="0.18"/>
      <path d="M${cx - 120} ${cy + 230} Q${cx} ${cy - 40} ${cx + 120} ${cy + 230} Z" fill="${accent}" opacity="0.55"/>
      <circle cx="${cx}" cy="${cy - 60}" r="62" fill="${accent}" opacity="0.65"/>`;
  }
  if (motif === "peacock") {
    const feathers = Array.from({ length: 7 }, (_, i) => {
      const angle = -60 + i * 20;
      return `<g transform="rotate(${angle} ${cx} ${cy + 220})">
        <line x1="${cx}" y1="${cy + 220}" x2="${cx}" y2="${cy - 120}" stroke="${accent}" stroke-width="4"/>
        <ellipse cx="${cx}" cy="${cy - 150}" rx="34" ry="52" fill="${accent}" opacity="0.85"/>
        <ellipse cx="${cx}" cy="${cy - 146}" rx="16" ry="26" fill="#0b2a55"/>
      </g>`;
    }).join("");
    return feathers;
  }
  const petals = Array.from({ length: 8 }, (_, i) => {
    const angle = i * 45;
    return `<ellipse cx="${cx}" cy="${cy - 95}" rx="40" ry="95" fill="${accent}" opacity="0.7" transform="rotate(${angle} ${cx} ${cy})"/>`;
  }).join("");
  return `${petals}<circle cx="${cx}" cy="${cy}" r="48" fill="${accent}"/>`;
}

function framedSvg(width: number, height: number, palette: Palette, motif: Motif, label: string) {
  const pad = Math.round(width * 0.06);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="${palette.bg}"/>
    <rect x="${pad}" y="${pad}" width="${width - 2 * pad}" height="${height - 2 * pad}" rx="18"
      fill="${palette.inner}" stroke="${palette.accent}" stroke-width="12"/>
    <rect x="${pad + 22}" y="${pad + 22}" width="${width - 2 * pad - 44}" height="${height - 2 * pad - 44}" rx="10"
      fill="none" stroke="${palette.accent}" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
    ${motifSvg(motif, width / 2, height / 2, palette.accent)}
    <text x="50%" y="${height - pad - 46}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(width / 18)}"
      fill="${palette.accent}" letter-spacing="4">${label}</text>
  </svg>`;
}

function bannerSvg(width: number, height: number, palette: Palette) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><radialGradient id="g" cx="70%" cy="50%" r="60%">
      <stop offset="0%" stop-color="${palette.inner}"/><stop offset="100%" stop-color="${palette.bg}"/>
    </radialGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <g transform="translate(${width * 0.72 - width / 2} 0)">${motifSvg("peacock", width / 2, height / 2 + 40, palette.accent)}</g>
    <rect x="0" y="${height - 10}" width="100%" height="10" fill="${palette.accent}" opacity="0.8"/>
  </svg>`;
}

async function write(svg: string, file: string, quality = 72): Promise<void> {
  await sharp(Buffer.from(svg)).webp({ quality, effort: 6 }).toFile(path.join(OUT, file));
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const motifs: Motif[] = ["halo", "peacock", "lotus"];
  for (const [index, palette] of PALETTES.entries()) {
    const motif = motifs[index % motifs.length] ?? "halo";
    // Painting: 4:5 portrait, a second "detail" view for the gallery.
    await write(framedSvg(800, 1000, palette, motif, "SAMPLE"), `painting-${palette.name}.webp`);
    await write(
      framedSvg(800, 1000, palette, motifs[(index + 1) % motifs.length] ?? "lotus", "DETAIL"),
      `painting-${palette.name}-detail.webp`,
    );
  }
  await write(bannerSvg(1600, 700, PALETTES[0]!), "banner-1.webp", 70);
  await write(bannerSvg(1600, 700, PALETTES[1]!), "banner-2.webp", 70);
  await write(framedSvg(800, 600, PALETTES[2]!, "lotus", "MEDIA"), "media.webp");
  await write(framedSvg(600, 600, PALETTES[4]!, "halo", "REFERENCE"), "reference.webp");
  console.warn(`placeholders written to ${OUT}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
