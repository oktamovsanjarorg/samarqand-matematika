import type { AdminOfflineResultRow, AdminOfflineTestDetail } from "@samarqand/shared";
import { box, colors, footer, header, PAD, render, SANS, text, fit, W, wrap, type Ctx } from "./canvas";
import { fmtDay, fmtScore, scoringNote } from "./offline";

type Row = AdminOfflineResultRow;

/** Kanal uchun qisqa ism (T-266): familiyadan keyin ism bosh harfi: "Karimov Aziz" → "Karimov A." */
export function shortName(full: string): string {
  const [last = "", first] = full.trim().split(/\s+/);
  return first ? `${last} ${first.charAt(0).toUpperCase()}.` : last;
}

const nameOf = (r: Row) => r.userName ?? r.name;

/** Reytingdagi o'rin: bir xil ball bir xil o'rin */
const place = (rows: Row[], r: Row) => rows.filter((x) => x.score > r.score).length + 1;

export const TOPS = [10, 20, 0] as const;
export type Top = (typeof TOPS)[number];

export const topRows = (t: AdminOfflineTestDetail, top: Top) => (top ? t.rows.slice(0, top) : t.rows);

const MEDAL = ["🥇", "🥈", "🥉"];

/** Kanal posti matni: sarlavha, sana, eng yaxshilar, ball shkalasi */
export function postText(t: AdminOfflineTestDetail, top: Top): string {
  const rows = topRows(t, top);
  const lines = rows.map((r) => {
    const p = place(t.rows, r);
    return `${MEDAL[p - 1] ?? `${p}.`} ${shortName(nameOf(r))} — ${fmtScore(r.score)} ball`;
  });
  return [
    `📊 ${t.title}`,
    `${fmtDay(t.date)} · ${t.rows.length} ta qatnashchi`,
    "",
    top ? `Eng yaxshi ${rows.length} ta natija:` : "Natijalar:",
    ...lines,
    "",
    `${scoringNote(t)}. Har kim oʻz natijasini botda koʻradi.`,
  ].join("\n");
}

function rankRow(ctx: Ctx, r: Row, at: { y: number; p: number; odd: boolean }): void {
  const c = colors();
  const { y, p } = at;
  box(ctx, [PAD, y, W - PAD * 2, 68], at.odd ? c.page : c.card);
  ctx.beginPath();
  ctx.arc(PAD + 44, y + 34, 24, 0, Math.PI * 2);
  ctx.fillStyle = p <= 3 ? c.accent : c.line;
  ctx.fill();
  text(ctx, String(p), [PAD + 44, y + 44], {
    font: `800 26px ${SANS}`,
    color: p <= 3 ? c.white : c.ink,
    align: "center",
  });
  const value = fmtScore(r.score);
  ctx.font = `800 30px ${SANS}`;
  const vw = ctx.measureText(value).width;
  text(ctx, value, [W - PAD - 24, y + 45], { font: `800 30px ${SANS}`, color: c.brand, align: "right" });
  const extra = `${r.correct} ta  `;
  ctx.font = `700 24px ${SANS}`;
  const ew = ctx.measureText(extra).width;
  text(ctx, extra, [W - PAD - 24 - vw - 12, y + 44], {
    font: `700 24px ${SANS}`,
    color: c.hint,
    align: "right",
  });
  ctx.font = `700 30px ${SANS}`;
  const name = fit(ctx, shortName(nameOf(r)), W - PAD * 2 - 140 - vw - ew);
  text(ctx, name, [PAD + 88, y + 45], { font: `700 30px ${SANS}`, color: c.ink });
}

/** Kanal uchun reyting rasmi (PNG): Top 10 / 20 yoki hammasi. Juda uzun ro'yxat oxiri qirqiladi */
export function rankingImage(t: AdminOfflineTestDetail, top: Top) {
  return render((ctx) => {
    const sub = `${fmtDay(t.date)} · ${t.rows.length} ta qatnashchi · ball ${t.scaleMax} dan`;
    let y = header(ctx, { label: "Offline test · natijalar", title: t.title, sub }) + 32;
    for (const [i, r] of topRows(t, top).entries()) {
      if (y > 7700) break;
      rankRow(ctx, r, { y, p: place(t.rows, r), odd: i % 2 === 1 });
      y += 76;
    }
    return footer(ctx, y + 24);
  });
}

function tiles(ctx: Ctx, y: number, items: [string, string][]): number {
  const c = colors();
  const w = (W - PAD * 2 - 24 * (items.length - 1)) / items.length;
  items.forEach(([label, value], i) => {
    const x = PAD + i * (w + 24);
    box(ctx, [x, y, w, 150], c.card, 20);
    text(ctx, label, [x + w / 2, y + 50], { font: `700 24px ${SANS}`, color: c.hint, align: "center" });
    text(ctx, value, [x + w / 2, y + 116], { font: `800 52px ${SANS}`, color: c.ink, align: "center" });
  });
  return y + 150;
}

/** O'quvchining natija kartasi (PNG): botga kirmagan o'quvchiga yuborish yoki chop etish uchun */
export function resultCardImage(t: AdminOfflineTestDetail, r: Row) {
  return render((ctx) => {
    const c = colors();
    const p = place(t.rows, r);
    const sub = `${fmtDay(t.date)} · ${t.rows.length} qatnashchidan ${p}-oʻrin`;
    let y = header(ctx, { label: `${t.title} · natija kartasi`, title: nameOf(r), sub }) + 40;
    y = tiles(ctx, y, [
      ["Ball", `${fmtScore(r.score)}`],
      ["Toʻgʻri", `${r.correct}/${t.questionCount}`],
      ["Daraja", r.grade ?? "—"],
    ]);
    y += 80;
    text(ctx, `Foiz: ${fmtScore(r.percent)}% · xato ${r.wrong} · boʻsh ${r.blank}`, [PAD, y], {
      font: `700 28px ${SANS}`,
      color: c.ink,
    });
    const wrong = [...r.answers].flatMap((x, j) => (x === "c" || x === "-" ? [] : [j + 1]));
    if (wrong.length) {
      y += 64;
      text(ctx, `Xato yoki boʻsh savollar (${wrong.length} ta)`, [PAD, y], {
        font: `800 26px ${SANS}`,
        color: c.danger,
      });
      ctx.font = `600 26px ${SANS}`;
      for (const l of wrap(ctx, wrong.join(", "), W - PAD * 2, 6))
        text(ctx, l, [PAD, (y += 42)], { font: `600 26px ${SANS}`, color: c.hint });
    }
    return footer(ctx, y + 48);
  });
}
