import type { CsvCell } from "@samarqand/shared";
import { colors, fit, SANS, token, type Ctx } from "./canvas";
import { FOOTER, INTRO_SIZE, layoutTable, MARGIN, TITLE_SIZE, type TableLayout } from "./pdf-layout";
import { imagesToPdf, type PdfPage } from "./pdf-writer";

/** Piksel / pt: 2 → ~144 dpi, chop etishda harflar tiniq, fayl yengil */
const SCALE = 2;
const PAD_X = 4;

const font = (size: number, bold: boolean) => `${bold ? 700 : 500} ${size}px ${SANS}`;

function jpegBytes(canvas: HTMLCanvasElement): Uint8Array {
  const b64 = canvas.toDataURL("image/jpeg", 0.9).split(",")[1] ?? "";
  return Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
}

function context(canvas: HTMLCanvasElement): Ctx {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kanvas ishlamadi");
  return ctx;
}

type Colors = ReturnType<typeof colors> & { head: string; zebra: string };

interface Row {
  cells: string[];
  y: number;
  bold: boolean;
  fill?: string;
}

function drawRow(ctx: Ctx, l: TableLayout, o: Row, c: Colors) {
  const total = l.widths.reduce((a, b) => a + b, 0);
  if (o.fill) {
    ctx.fillStyle = o.fill;
    ctx.fillRect(MARGIN, o.y, total, l.rowH);
  }
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 0.5;
  ctx.font = font(l.font, o.bold);
  ctx.fillStyle = c.ink;
  ctx.textBaseline = "middle";
  let x = MARGIN;
  l.widths.forEach((w, i) => {
    ctx.strokeRect(x, o.y, w, l.rowH);
    ctx.fillText(fit(ctx, o.cells[i] ?? "", w - PAD_X * 2), x + PAD_X, o.y + l.rowH / 2);
    x += w;
  });
}

function drawIntro(ctx: Ctx, lines: string[], c: Colors): number {
  let y = MARGIN + TITLE_SIZE;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c.ink;
  ctx.font = font(TITLE_SIZE, true);
  ctx.fillText(lines[0] ?? "", MARGIN, y);
  ctx.fillStyle = c.hint;
  ctx.font = font(INTRO_SIZE, false);
  for (const line of lines.slice(1)) {
    y += INTRO_SIZE * 1.6;
    ctx.fillText(line, MARGIN, y);
  }
  return y + 12;
}

function drawPage(l: TableLayout, i: number, lines: string[]): PdfPage {
  const body = l.pages[i] ?? [];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(l.page.w * SCALE);
  canvas.height = Math.round(l.page.h * SCALE);
  const ctx = context(canvas);
  const c = { ...colors(), head: token("brand", 0.1), zebra: token("hint", 0.06) };
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = c.white;
  ctx.fillRect(0, 0, l.page.w, l.page.h);
  let y = i === 0 ? drawIntro(ctx, lines, c) : MARGIN;
  drawRow(ctx, l, { cells: l.head, y, bold: true, fill: c.head }, c);
  body.forEach((r, k) => {
    y += l.rowH;
    drawRow(ctx, l, { cells: r, y, bold: false, ...(k % 2 ? { fill: c.zebra } : {}) }, c);
  });
  ctx.textBaseline = "alphabetic";
  ctx.font = font(7, false);
  ctx.fillStyle = c.hint;
  const foot = `${i + 1} / ${l.pages.length}`;
  ctx.fillText(foot, l.page.w - MARGIN - ctx.measureText(foot).width, l.page.h - MARGIN - FOOTER / 2 + 8);
  return { jpeg: jpegBytes(canvas), px: { w: canvas.width, h: canvas.height }, pt: l.page };
}

/**
 * T-389: jadvalni PDF qilib yasaydi (A4; ustun ko'p bo'lsa yotiq). Telegram ichida "chop etish" oynasi
 * ochilmaydi, shuning uchun PDF brauzerda yasaladi va bot orqali yuboriladi
 */
export async function tablePdf(rows: CsvCell[][], lines: string[]): Promise<Blob> {
  await Promise.all([document.fonts.load(font(10, false)), document.fonts.load(font(10, true))]);
  const ctx = context(document.createElement("canvas"));
  const measure = (text: string, size: number, bold: boolean) => {
    ctx.font = font(size, bold);
    return ctx.measureText(text).width;
  };
  const l = layoutTable(rows, measure, lines.length);
  const pages = l.pages.map((_, i) => drawPage(l, i, lines));
  return new Blob([imagesToPdf(pages) as BlobPart], { type: "application/pdf" });
}
