import { cell, type RichBlock, type RichMessage } from "./rich-card";

/**
 * T-307: xodimga xabar bitta ta'rifdan ikki ko'rinishda: boy xabar (sarlavha, jadval, ro'yxat) va
 * Telegram rad etsa o'sha faktlar oddiy HTML matn bo'lib. Matnlar qisqa: nima bo'ldi, kim, nima qilish kerak.
 */
export interface Note {
  /** Sarlavha belgisi bilan: "🆕 Yangi oʻquvchi" */
  title: string;
  /** Kim yoki nima haqida, qalin: o'quvchi ismi, test nomi */
  subject?: string;
  /** Jadval: [nomi, qiymati] */
  rows?: [string, string][];
  /** Diqqat talab qiladigan faktlar (⚠️ bilan) */
  warnings?: string[];
  /** Sarlavhali ro'yxat: o'xshash yozuvlar, ishlar */
  list?: { title: string; items: string[] };
  /** Pastda: nima qilish kerak (bitta gap) */
  hint?: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function noteHtml(n: Note): string {
  const lines = [`<b>${esc(n.title)}</b>`];
  if (n.subject) lines.push(`<b>${esc(n.subject)}</b>`);
  for (const [k, v] of n.rows ?? []) lines.push(`${esc(k)}: <b>${esc(v)}</b>`);
  for (const w of n.warnings ?? []) lines.push(`⚠️ ${esc(w)}`);
  if (n.list?.items.length)
    lines.push("", `${esc(n.list.title)}:`, ...n.list.items.map((i) => `• ${esc(i)}`));
  if (n.hint) lines.push("", `<i>${esc(n.hint)}</i>`);
  return lines.join("\n");
}

export function noteRich(n: Note): RichMessage {
  const blocks: RichBlock[] = [{ type: "heading", size: 3, text: n.title }];
  if (n.subject) blocks.push({ type: "paragraph", text: { type: "bold", text: n.subject } });
  if (n.rows?.length)
    blocks.push({
      type: "table",
      is_bordered: true,
      is_striped: true,
      cells: n.rows.map(([k, v]) => [cell(k), cell({ type: "bold", text: v }, "right")]),
    });
  for (const w of n.warnings ?? []) blocks.push({ type: "paragraph", text: `⚠️ ${w}` });
  if (n.list?.items.length) {
    blocks.push({ type: "paragraph", text: { type: "bold", text: n.list.title } });
    blocks.push({
      type: "list",
      items: n.list.items.map((i) => ({ blocks: [{ type: "paragraph", text: i }] })),
    });
  }
  if (n.hint) blocks.push({ type: "footer", text: n.hint });
  return { blocks };
}
