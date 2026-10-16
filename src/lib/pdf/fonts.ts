// @pdf-lib/fontkit shapes Devanagari with generator code compiled for a global regeneratorRuntime;
// without it any Hindi text throws. This import defines that global.
import "regenerator-runtime/runtime";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import type { PDFDocument, PDFFont } from "pdf-lib";

// Noto fonts (SIL Open Font License, assets/fonts/README.md) embedded in every PDF, so the rupee
// sign and Hindi names print (05-integrations.md, PDFs). Files are read once per process and
// subset into each document, which keeps a one-page PDF small.

const FILES = {
  regular: "NotoSans-Regular.ttf",
  bold: "NotoSans-Bold.ttf",
  devanagari: "NotoSansDevanagari-Regular.ttf",
  devanagariBold: "NotoSansDevanagari-Bold.ttf",
  serifBold: "NotoSerif-Bold.ttf",
} as const;

export type FontName = keyof typeof FILES;
export type FontSet = Record<FontName, PDFFont>;

const cache = new Map<FontName, Promise<Buffer>>();

function load(name: FontName): Promise<Buffer> {
  let bytes = cache.get(name);
  if (!bytes) {
    bytes = readFile(path.join(process.cwd(), "assets", "fonts", FILES[name]));
    cache.set(name, bytes);
  }
  return bytes;
}

export async function embedFonts(doc: PDFDocument): Promise<FontSet> {
  doc.registerFontkit(fontkit);
  const entries = await Promise.all(
    (Object.keys(FILES) as FontName[]).map(
      async (name) => [name, await doc.embedFont(await load(name), { subset: true })] as const,
    ),
  );
  return Object.fromEntries(entries) as FontSet;
}

/** Devanagari letters, signs and the danda. */
export function isDevanagari(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return (
    (code >= 0x0900 && code <= 0x097f) || (code >= 0xa8e0 && code <= 0xa8ff) || code === 0x20f0
  );
}

export interface TextRun {
  text: string;
  devanagari: boolean;
}

/** Splits text into runs per script; spaces stay with the run around them. */
export function scriptRuns(text: string): TextRun[] {
  const runs: TextRun[] = [];
  for (const char of text) {
    const devanagari =
      char === " " && runs.length > 0 ? runs[runs.length - 1]!.devanagari : isDevanagari(char);
    const last = runs[runs.length - 1];
    if (last && last.devanagari === devanagari) last.text += char;
    else runs.push({ text: char, devanagari });
  }
  return runs;
}
