import { WIDGET_COLORS as C } from "@samarqand/ui-tokens/widget";

export type CardTone = "good" | "warn" | "bad" | "none";

/** Bot xabaridagi kartochka (T-304): kichik sarlavha, katta qiymat, izoh, ixtiyoriy foiz chizig'i va qatorlar */
export interface WidgetCard {
  /** Tepada kichik: "Haftalik test", "Davomat" */
  kicker: string;
  /** Kim haqida: farzand ismi */
  title: string;
  /** R-12: javobning o'zi ("Anvar darsga keldi"): boy xabarda sarlavha bo'ladi, natija qatori takrorlanmaydi */
  headline?: string;
  /** Katta qiymat: "18/25", "Kelmadi" */
  value: string;
  tone: CardTone;
  /** Qiymat ostida: "3/40-o'rin", "06.12, Algebra guruhi" */
  note?: string;
  /** 0..100: foiz chizig'i */
  percent?: number;
  /** Pastdagi qo'shimcha qatorlar: [nomi, qiymati] */
  rows?: [string, string][];
}

const TONE: Record<CardTone, string> = { good: C.success, warn: C.accent, bad: C.danger, none: C.brand };

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );

function bar(percent: number, color: string) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  return `<div style="height:8px;border-radius:4px;background:${C.surface};margin-top:10px"><div style="height:8px;width:${p}%;border-radius:4px;background:${color}"></div></div>`;
}

function rows(list: [string, string][]) {
  return list
    .map(
      ([k, v]) =>
        `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid ${C.surface};font-size:13px"><span style="color:${C.hint}">${esc(k)}</span><b>${esc(v)}</b></div>`,
    )
    .join("");
}

/**
 * Vidjet HTML'i (Bot API 10.4 sendWidget): JS'siz, faqat HTML va CSS, o'z oq fonida. Ma'lumot ichiga
 * yoziladi va qochiriladi (esc). Telegram cheklovi: 32 KB (siqilgach 4 KB); kartochka ~1-2 KB
 */
export function widgetCardHtml(c: WidgetCard): string {
  const color = TONE[c.tone];
  return [
    `<div style="font-family:system-ui,-apple-system,sans-serif;background:${C.bg};color:${C.text};padding:14px 16px;border-radius:14px">`,
    `<div style="font-size:12px;font-weight:600;color:${C.hint}">${esc(c.kicker)}</div>`,
    `<div style="font-size:16px;font-weight:700;margin-top:2px">${esc(c.title)}</div>`,
    `<div style="font-size:30px;font-weight:800;color:${color};margin-top:6px">${esc(c.value)}</div>`,
    c.note ? `<div style="font-size:13px;color:${C.hint}">${esc(c.note)}</div>` : "",
    c.percent === undefined ? "" : bar(c.percent, color),
    c.rows?.length ? `<div style="margin-top:10px">${rows(c.rows)}</div>` : "",
    "</div>",
  ].join("");
}
