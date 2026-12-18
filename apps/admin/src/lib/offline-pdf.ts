import { colors, fit, SANS, token, wrap, type Ctx } from "./canvas";
import { GOOD, OK, type OfflineReport } from "./offline-report";
import { FOOTER, layoutTable, MARGIN, type TableLayout } from "./pdf-layout";
import { imagesToPdf, type PdfPage } from "./pdf-writer";

/** Piksel / pt: 2 → ~144 dpi */
const SCALE = 2;
const PAD_X = 4;
const BAND_H = 58;
const CARD_H = 46;
const GAP = 6;
/** Birinchi sahifa tepa bloki: logo bandi + kartalar + bo'shliq */
const INTRO_PT = BAND_H + GAP + CARD_H + 10;
const LEGEND_SIZE = 8;

const font = (size: number, bold: boolean) => `${bold ? 700 : 500} ${size}px ${SANS}`;

interface Palette extends ReturnType<typeof colors> {
  brandSoft: string;
  zebra: string;
  good: string;
  mid: string;
  bad: string;
  gold: string;
  silver: string;
  bronze: string;
  soft: string;
}

const palette = (): Palette => ({
  ...colors(),
  brandSoft: token("brand", 0.1),
  zebra: token("hint", 0.05),
  good: token("success", 0.13),
  mid: token("accent", 0.16),
  bad: token("danger", 0.12),
  gold: token("accent"),
  silver: token("hint"),
  bronze: token("av-1"),
  soft: token("soft"),
});

function context(canvas: HTMLCanvasElement): Ctx {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kanvas ishlamadi");
  return ctx;
}

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = "/admin/logo.jpg";
  });
}

/** Chizish konteksti, ranglar va sahifa kengligi */
interface G {
  ctx: Ctx;
  c: Palette;
  w: number;
}

/** [x, y, kenglik, balandlik, burchak radiusi] */
type Box = [number, number, number, number, number];

function round(ctx: Ctx, [x, y, w, h, r]: Box, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function text(ctx: Ctx, s: string, at: [number, number], o: { size: number; bold?: boolean; color: string }) {
  ctx.font = font(o.size, !!o.bold);
  ctx.fillStyle = o.color;
  ctx.fillText(s, at[0], at[1]);
}

function drawBand({ ctx, c, w }: G, r: OfflineReport, logo: HTMLImageElement | null) {
  const bw = w - MARGIN * 2;
  round(ctx, [MARGIN, MARGIN, bw, BAND_H, 8], c.brand);
  let x = MARGIN + 12;
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, MARGIN + 9, 40, 40, 8);
    ctx.clip();
    ctx.drawImage(logo, x, MARGIN + 9, 40, 40);
    ctx.restore();
    x += 52;
  }
  ctx.textBaseline = "alphabetic";
  text(ctx, "SAMARQAND MATEMATIKA", [x, MARGIN + 17], {
    size: 6.5,
    bold: true,
    color: "rgb(255 255 255 / 0.7)",
  });
  ctx.font = font(15, true);
  text(ctx, fit(ctx, r.title, bw - (x - MARGIN) - 12), [x, MARGIN + 34], {
    size: 15,
    bold: true,
    color: c.white,
  });
  text(ctx, fit(ctx, r.meta.join("  ·  "), bw - (x - MARGIN) - 12), [x, MARGIN + 48], {
    size: 8,
    color: "rgb(255 255 255 / 0.9)",
  });
}

function drawCards({ ctx, c, w }: G, r: OfflineReport) {
  const y = MARGIN + BAND_H + GAP;
  const cw = (w - MARGIN * 2 - GAP * (r.cards.length - 1)) / r.cards.length;
  r.cards.forEach((card, i) => {
    const x = MARGIN + i * (cw + GAP);
    round(ctx, [x, y, cw, CARD_H, 6], c.brandSoft);
    text(ctx, fit(ctx, card.label, cw - 16), [x + 8, y + 12], { size: 7, color: c.hint });
    text(ctx, card.value, [x + 8, y + 29], { size: 15, bold: true, color: c.brand });
    text(ctx, fit(ctx, card.sub, cw - 16), [x + 8, y + 40], { size: 6.5, color: c.hint });
  });
}

function percentFill(p: number, c: Palette) {
  return p >= GOOD ? c.good : p >= OK ? c.mid : c.bad;
}

function medal(rank: number, c: Palette) {
  return rank === 1 ? c.gold : rank === 2 ? c.silver : rank === 3 ? c.bronze : null;
}

function drawHead({ ctx, c }: G, l: TableLayout, r: OfflineReport, y: number) {
  const total = l.widths.reduce((a, b) => a + b, 0);
  const g = r.group;
  const gx = g ? MARGIN + l.widths.slice(0, g.from).reduce((a, b) => a + b, 0) : 0;
  const gw = g ? l.widths.slice(g.from, g.from + g.count).reduce((a, b) => a + b, 0) : 0;
  round(ctx, [MARGIN, y + (g ? l.rowH : 0), total, l.rowH, 0], c.brand);
  if (g) {
    ctx.fillStyle = c.brandSoft;
    ctx.fillRect(gx, y, gw, l.rowH);
    ctx.fillStyle = c.brand;
    ctx.fillRect(gx, y + l.rowH - 0.75, gw, 0.75);
    ctx.font = font(l.font, true);
    ctx.fillStyle = c.brand;
    ctx.textAlign = "center";
    ctx.fillText(fit(ctx, g.label, gw - 8), gx + gw / 2, y + l.rowH / 2);
    ctx.textAlign = "left";
  }
  const hy = y + (g ? l.rowH : 0);
  ctx.font = font(l.font, true);
  ctx.fillStyle = c.white;
  let x = MARGIN;
  l.widths.forEach((w, i) => {
    const left = i === 1;
    ctx.textAlign = left ? "left" : "center";
    ctx.fillText(fit(ctx, l.head[i] ?? "", w - PAD_X * 2), left ? x + PAD_X : x + w / 2, hy + l.rowH / 2);
    x += w;
  });
  ctx.textAlign = "left";
}

function drawBodyRow({ ctx, c }: G, l: TableLayout, r: OfflineReport, pos: { at: number; y: number }) {
  const { at, y } = pos;
  const total = l.widths.reduce((a, b) => a + b, 0);
  const row = r.rows[at];
  const cells = row?.cells ?? [];
  if (at % 2) {
    ctx.fillStyle = c.zebra;
    ctx.fillRect(MARGIN, y, total, l.rowH);
  }
  ctx.fillStyle = c.line;
  ctx.fillRect(MARGIN, y + l.rowH - 0.4, total, 0.4);
  let x = MARGIN;
  l.widths.forEach((w, i) => {
    const mid = y + l.rowH / 2;
    if (i === r.percentCol && row) {
      ctx.fillStyle = percentFill(row.percent, c);
      ctx.fillRect(x + 0.5, y + 0.5, w - 1, l.rowH - 1);
    }
    const m = i === r.rankCol && row ? medal(row.rank, c) : null;
    if (m)
      round(ctx, [x + w / 2 - l.rowH * 0.42, y + l.rowH * 0.08, l.rowH * 0.84, l.rowH * 0.84, l.rowH], m);
    const left = i === 1;
    ctx.font = font(l.font, i === 1 || i === r.percentCol || !!m);
    ctx.fillStyle = m ? c.white : c.ink;
    ctx.textAlign = left ? "left" : "center";
    ctx.fillText(fit(ctx, cells[i] ?? "", w - PAD_X * 2), left ? x + PAD_X : x + w / 2, mid);
    x += w;
  });
  ctx.textAlign = "left";
}

/** Izoh qatorlari: atama qalin, ta'rif yoniga; har biri kerak bo'lsa 2-3 qatorga o'raladi */
function legendBlocks(ctx: Ctx, r: OfflineReport, w: number) {
  const tw = 78;
  ctx.font = font(LEGEND_SIZE, false);
  return r.legend.map((e) => ({ term: e.term, lines: wrap(ctx, e.text, w - MARGIN * 2 - tw - 10, 3) }));
}

const legendHeight = (blocks: ReturnType<typeof legendBlocks>) =>
  22 + blocks.reduce((a, b) => a + b.lines.length * LEGEND_SIZE * 1.45 + 3, 0);

function drawLegend({ ctx, c, w }: G, blocks: ReturnType<typeof legendBlocks>, y0: number) {
  const h = legendHeight(blocks);
  round(ctx, [MARGIN, y0, w - MARGIN * 2, h, 6], c.brandSoft);
  ctx.textBaseline = "alphabetic";
  text(ctx, "Izoh: ustunlar nimani anglatadi", [MARGIN + 10, y0 + 14], {
    size: 8.5,
    bold: true,
    color: c.brand,
  });
  let y = y0 + 14 + LEGEND_SIZE * 1.6;
  for (const b of blocks) {
    ctx.font = font(LEGEND_SIZE, true);
    text(ctx, fit(ctx, b.term, 70), [MARGIN + 10, y], { size: LEGEND_SIZE, bold: true, color: c.ink });
    for (const line of b.lines) {
      text(ctx, line, [MARGIN + 88, y], { size: LEGEND_SIZE, color: c.ink });
      y += LEGEND_SIZE * 1.45;
    }
    y += 3;
  }
  ctx.textBaseline = "middle";
}

interface Job {
  l: TableLayout;
  r: OfflineReport;
  c: Palette;
  logo: HTMLImageElement | null;
  blocks: ReturnType<typeof legendBlocks>;
  /** Izoh oxirgi jadval sahifasiga sig'madimi: alohida sahifa */
  extra: boolean;
  total: number;
}

function newPage(j: Job) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(j.l.page.w * SCALE);
  canvas.height = Math.round(j.l.page.h * SCALE);
  const ctx = context(canvas);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = j.c.white;
  ctx.fillRect(0, 0, j.l.page.w, j.l.page.h);
  return { canvas, ctx };
}

function finish(j: Job, canvas: HTMLCanvasElement, ctx: Ctx, i: number): PdfPage {
  ctx.textBaseline = "alphabetic";
  const foot = `${i + 1} / ${j.total}`;
  text(ctx, "Samarqand matematika", [MARGIN, j.l.page.h - MARGIN - FOOTER / 2 + 8], {
    size: 7,
    color: j.c.hint,
  });
  ctx.font = font(7, false);
  const fw = ctx.measureText(foot).width;
  text(ctx, foot, [j.l.page.w - MARGIN - fw, j.l.page.h - MARGIN - FOOTER / 2 + 8], {
    size: 7,
    color: j.c.hint,
  });
  const b64 = canvas.toDataURL("image/jpeg", 0.92).split(",")[1] ?? "";
  const jpeg = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  return { jpeg, px: { w: canvas.width, h: canvas.height }, pt: j.l.page };
}

function tablePage(j: Job, i: number): PdfPage {
  const { canvas, ctx } = newPage(j);
  const { l, r, c } = j;
  const g: G = { ctx, c, w: l.page.w };
  let y = MARGIN;
  if (i === 0) {
    drawBand(g, r, j.logo);
    drawCards(g, r);
    y += INTRO_PT;
  }
  ctx.textBaseline = "middle";
  drawHead(g, l, r, y);
  y += l.rowH * (r.group ? 2 : 1);
  const body = l.pages[i] ?? [];
  const base = l.pages.slice(0, i).reduce((a, p) => a + p.length, 0);
  body.forEach((_, k) => {
    drawBodyRow(g, l, r, { at: base + k, y });
    y += l.rowH;
  });
  const last = i === l.pages.length - 1;
  if (last && !j.extra) drawLegend(g, j.blocks, y + 12);
  return finish(j, canvas, ctx, i);
}

function legendPage(j: Job): PdfPage {
  const { canvas, ctx } = newPage(j);
  drawLegend({ ctx, c: j.c, w: j.l.page.w }, j.blocks, MARGIN);
  return finish(j, canvas, ctx, j.total - 1);
}

/**
 * Offline test natijalari PDF'i (T-389 → yangi dizayn): brend bandi, xulosa kartalari, zebra jadval,
 * top-3 belgisi, foiz rangi, bo'limlar guruh sarlavhasi ostida va tagida izoh. A4, har sahifada jadval sarlavhasi
 */
export async function offlinePdf(r: OfflineReport): Promise<Blob> {
  const [logo] = await Promise.all([
    loadLogo(),
    document.fonts.load(font(10, false)),
    document.fonts.load(font(10, true)),
  ]);
  const probe = context(document.createElement("canvas"));
  const measure = (s: string, size: number, bold: boolean) => {
    probe.font = font(size, bold);
    return probe.measureText(s).width;
  };
  const rows = [r.head, ...r.rows.map((x) => x.cells)];
  const l = layoutTable(rows, measure, 0, { headRows: r.group ? 2 : 1, introPt: INTRO_PT });
  const room = l.page.w - MARGIN * 2;
  const sum = l.widths.reduce((a, b) => a + b, 0);
  if (sum < room) l.widths = l.widths.map((w) => (w * room) / sum);
  const c = palette();
  probe.font = font(LEGEND_SIZE, false);
  const blocks = legendBlocks(probe, r, l.page.w);
  const rowsUsed = (l.pages.at(-1)?.length ?? 0) + (r.group ? 2 : 1);
  const used = MARGIN + (l.pages.length === 1 ? INTRO_PT : 0) + rowsUsed * l.rowH + 12;
  const extra = used + legendHeight(blocks) > l.page.h - MARGIN - FOOTER;
  const total = l.pages.length + (extra ? 1 : 0);
  const job: Job = { l, r, c, logo, blocks, extra, total };
  const pages = l.pages.map((_, i) => tablePage(job, i));
  if (extra) pages.push(legendPage(job));
  return new Blob([imagesToPdf(pages) as BlobPart], { type: "application/pdf" });
}
