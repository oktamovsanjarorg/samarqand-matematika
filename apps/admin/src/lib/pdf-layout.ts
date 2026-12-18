import type { CsvCell } from "@samarqand/shared";

/** T-389: jadvalni A4 sahifalarga joylash (pt). Matn o'lchami tashqaridan: kanvas yoki testda soxta */
export type Measure = (text: string, size: number, bold: boolean) => number;

export const A4 = { w: 595.28, h: 841.89 };
export const MARGIN = 28;
const PAD_X = 4;
const SIZES = [9, 8, 7, 6];
const MIN_SIZE = 6;
/** Bitta ustun sahifa kengligining ko'pi bilan shuncha qismi (uzun ism hammasini egallamasin) */
const MAX_COL = 0.4;
export const TITLE_SIZE = 15;
export const INTRO_SIZE = 9;
export const FOOTER = 16;

export interface TableLayout {
  page: { w: number; h: number };
  font: number;
  rowH: number;
  widths: number[];
  /** Har sahifadagi jadval tanasi qatorlari (sarlavha qatori har sahifada takrorlanadi) */
  pages: string[][][];
  head: string[];
}

/** Son: o'nli vergul bilan (1,5), bo'sh katak: "" */
export const cellText = (c: CsvCell) =>
  c === null ? "" : typeof c === "number" ? String(c).replace(".", ",") : c;

function naturalWidths(rows: string[][], size: number, measure: Measure): number[] {
  const cols = Math.max(...rows.map((r) => r.length));
  return Array.from(
    { length: cols },
    (_, i) => Math.max(...rows.map((r, k) => measure(r[i] ?? "", size, k === 0))) + PAD_X * 2,
  );
}

/** Kenglik sig'masa: avval kichikroq shrift, keyin albom (yotiq) sahifa, oxiri ustunlarni siqish */
function fitWidths(rows: string[][], measure: Measure) {
  const usable = (w: number) => w - MARGIN * 2;
  for (const page of [A4, { w: A4.h, h: A4.w }])
    for (const font of SIZES) {
      const cap = usable(page.w) * MAX_COL;
      const widths = naturalWidths(rows, font, measure).map((w) => Math.min(w, cap));
      if (widths.reduce((a, b) => a + b, 0) <= usable(page.w)) return { page, font, widths };
    }
  const page = { w: A4.h, h: A4.w };
  const font = MIN_SIZE;
  const raw = naturalWidths(rows, font, measure).map((w) => Math.min(w, usable(page.w) * MAX_COL));
  const k = usable(page.w) / raw.reduce((a, b) => a + b, 0);
  return { page, font, widths: raw.map((w) => w * k) };
}

/** Birinchi sahifa tepasidagi sarlavha va izoh balandligi */
export const introHeight = (lines: number) =>
  TITLE_SIZE * 1.5 + Math.max(0, lines - 1) * INTRO_SIZE * 1.6 + 8;

/** headRows: sarlavha qatorlari soni (guruh sarlavhasi bilan 2); introPt: birinchi sahifa tepa bloki balandligi (pt) */
export interface LayoutOpts {
  headRows?: number;
  introPt?: number;
}

export function layoutTable(
  cells: CsvCell[][],
  measure: Measure,
  introLines: number,
  opts: LayoutOpts = {},
): TableLayout {
  const rows = cells.map((r) => r.map(cellText));
  const [head = [], ...body] = rows;
  const { page, font, widths } = fitWidths(rows.length ? rows : [[""]], measure);
  const rowH = Math.round(font * 1.9 * 10) / 10;
  const room = (first: boolean) =>
    Math.floor(
      (page.h - MARGIN * 2 - FOOTER - (first ? (opts.introPt ?? introHeight(introLines)) : 0)) / rowH,
    ) - (opts.headRows ?? 1);
  const pages: string[][][] = [];
  let rest = body;
  do {
    const n = Math.max(1, room(pages.length === 0));
    pages.push(rest.slice(0, n));
    rest = rest.slice(n);
  } while (rest.length);
  return { page, font, rowH, widths, pages, head };
}
