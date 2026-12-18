import type { CardTone, WidgetCard } from "./widget-card";

/**
 * T-306: Telegram boy xabari (Bot API 10.1 sendRichMessage, `blocks` ko'rinishi). Matn bloklarga oddiy
 * satr bo'lib tushadi: HTML emas, shuning uchun qochirish kerak emas va ism xabarni buza olmaydi.
 * Faqat bizga kerakli bloklar turi yozilgan.
 */
export type RichText = string | { type: "bold" | "italic"; text: RichText } | RichText[];
export interface RichCell {
  text: RichText;
  is_header?: true;
  align: "left" | "center" | "right";
  valign: "top" | "middle" | "bottom";
}
export type RichBlock =
  | { type: "heading"; text: RichText; size: number }
  | { type: "paragraph"; text: RichText }
  | { type: "table"; cells: RichCell[][]; is_bordered?: true; is_striped?: true }
  | { type: "list"; items: { blocks: RichBlock[] }[] }
  | { type: "footer"; text: RichText }
  | { type: "divider" };
export interface RichMessage {
  blocks: RichBlock[];
}

/** Holat belgisi: rang bera olmaymiz, shuning uchun bitta belgi; matnning o'zi ma'noni aytadi */
const MARK: Record<CardTone, string> = { good: "✅", warn: "⚠️", bad: "❌", none: "" };

export const cell = (text: RichText, align: RichCell["align"] = "left"): RichCell => ({
  text,
  align,
  valign: "middle",
});

/**
 * Kartochka → boy xabar: sarlavha (nima haqida), farzand ismi va izoh (sana, o'rin), asosiy natija qalin,
 * qolgani jadvalda.
 * Vidjet kartochkasidagi faktlar bilan bir xil (T-304), faqat Telegram'ning o'z ko'rinishida
 */
export function richCard(c: WidgetCard): RichMessage {
  if (c.headline) return headlineCard(c, c.headline);
  const value = c.percent === undefined ? c.value : `${c.value} (${Math.round(c.percent)}%)`;
  const rows: RichCell[][] = [
    [cell("Natija"), cell({ type: "bold", text: [MARK[c.tone], " ", value].join("").trim() }, "right")],
    ...(c.rows ?? []).map(([k, v]) => [cell(k), cell(v, "right")]),
  ];
  return {
    blocks: [
      { type: "heading", size: 3, text: c.kicker },
      {
        type: "paragraph",
        text: c.note ? [{ type: "bold", text: c.title }, ` · ${c.note}`] : { type: "bold", text: c.title },
      },
      { type: "table", is_bordered: true, is_striped: true, cells: rows },
    ],
  };
}

/** R-12: sarlavha javobning o'zi, ostida sana va (bo'lsa) qo'shimcha qatorlar */
function headlineCard(c: WidgetCard, headline: string): RichMessage {
  const blocks: RichBlock[] = [{ type: "heading", size: 3, text: headline }];
  if (c.note) blocks.push({ type: "paragraph", text: c.note });
  if (c.rows?.length)
    blocks.push({
      type: "table",
      is_bordered: true,
      is_striped: true,
      cells: c.rows.map(([k, v]) => [cell(k), cell(v, "right")]),
    });
  return { blocks };
}
