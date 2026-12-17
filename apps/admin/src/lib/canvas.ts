import { saveAndSend } from "./send-file";
/**
 * T-266: kanvasga chizish yordamchilari (natija rasmlari uchun). Ranglar faqat `ui-tokens` CSS
 * o'zgaruvchilaridan olinadi: kodda hex rang yozilmaydi.
 */
export type Ctx = CanvasRenderingContext2D;

export const W = 1080;
export const PAD = 64;
export const SANS = '"Commissioner Variable", system-ui, sans-serif';

/** `--c-brand` → "rgb(20 63 99 / 1)". T-369: har doim yorug' mavzudan: rasm chatga yuboriladi, panel rejimiga bog'liq emas */
export function token(name: string, alpha = 1): string {
  const probe = document.createElement("i");
  probe.dataset.scheme = "light";
  document.body.append(probe);
  const v = getComputedStyle(probe).getPropertyValue(`--c-${name}`).trim();
  probe.remove();
  return `rgb(${v || "0 0 0"} / ${alpha})`;
}

/** Rasm ranglari (yorug' mavzu tokenlari) */
export const colors = () => ({
  page: token("surface"),
  card: token("section"),
  brand: token("brand"),
  ink: token("text"),
  hint: token("hint"),
  accent: token("accent"),
  success: token("success"),
  danger: token("danger"),
  line: token("hint", 0.2),
  white: token("section"),
});

/** Sig'masa oxiri "…" bilan qisqartiriladi */
export function fit(ctx: Ctx, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/** Matnni qatorlarga bo'ladi; ko'pi bilan `lines` qator */
export function wrap(ctx: Ctx, text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/)) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  if (out.length > lines) out.splice(lines - 1, out.length, fit(ctx, out.slice(lines - 1).join(" "), max));
  return out;
}

export interface TextOpts {
  font: string;
  color: string;
  align?: CanvasTextAlign;
}

export function text(ctx: Ctx, s: string, at: [number, number], o: TextOpts): void {
  ctx.font = o.font;
  ctx.fillStyle = o.color;
  ctx.textAlign = o.align ?? "left";
  ctx.fillText(s, at[0], at[1]);
}

/** [x, y, kenglik, balandlik] */
export function box(ctx: Ctx, rect: [number, number, number, number], color: string, r = 16): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(...rect, r);
  ctx.fill();
}

/** Yuqori qism: brend ko'k fon, yorliq, sarlavha (2 qatorgacha) va izoh. Pastki chegarasini qaytaradi */
export function header(ctx: Ctx, lines: { label: string; title: string; sub: string }): number {
  const c = colors();
  ctx.font = `800 54px ${SANS}`;
  const title = wrap(ctx, lines.title, W - PAD * 2, 2);
  const h = 200 + title.length * 64;
  ctx.fillStyle = c.brand;
  ctx.fillRect(0, 0, W, h);
  text(ctx, lines.label.toUpperCase(), [PAD, 96], {
    font: `800 24px ${SANS}`,
    color: token("section", 0.75),
  });
  title.forEach((l, i) => text(ctx, l, [PAD, 170 + i * 64], { font: `800 54px ${SANS}`, color: c.white }));
  text(ctx, lines.sub, [PAD, h - 44], { font: `600 28px ${SANS}`, color: token("section", 0.85) });
  return h;
}

export function footer(ctx: Ctx, y: number): number {
  const c = colors();
  ctx.fillStyle = c.line;
  ctx.fillRect(PAD, y, W - PAD * 2, 2);
  text(ctx, "Samarqand matematika", [PAD, y + 56], { font: `800 30px ${SANS}`, color: c.brand });
  return y + 96;
}

/** Baland qoralama kanvasda chizib, haqiqiy balandlikka qirqadi */
export async function render(draw: (ctx: Ctx) => number): Promise<HTMLCanvasElement> {
  await document.fonts.load(`800 40px ${SANS}`).catch(() => undefined);
  const draft = document.createElement("canvas");
  draft.width = W;
  draft.height = 8000;
  const ctx = draft.getContext("2d");
  if (!ctx) throw new Error("Brauzer rasm chiza olmadi");
  ctx.fillStyle = colors().page;
  ctx.fillRect(0, 0, W, draft.height);
  const h = Math.ceil(draw(ctx));
  const out = document.createElement("canvas");
  out.width = W;
  out.height = h;
  out.getContext("2d")?.drawImage(draft, 0, 0);
  return out;
}

/** PNG qilib yuklab beradi va Telegram'ga yuboradi (T-309) */
export function downloadPng(canvas: HTMLCanvasElement, name: string): void {
  const file = `${name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "natija"}.png`;
  canvas.toBlob((b) => b && saveAndSend(b, file), "image/png");
}
