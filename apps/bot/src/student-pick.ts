import type { StudentPickResult } from "@samarqand/shared";
import type { InlineKeyboardButton, InlineKeyboardMarkup, MessageEntity } from "grammy/types";

/** T-196: guruh tugmasi bosilgandan keyin: qisqa javob (toast) va xabar oxiriga qo'shiladigan qator */
export interface PickOutcome {
  toast: string;
  /** null: xabar o'zgarmaydi, tugmalar qoladi (masalan tarmoq xatosi, qayta bosish mumkin) */
  note: string | null;
}

const where = (group: string | null) => group ?? "onlayn, guruhsiz";

/** result null: API javob bermadi */
export function pickOutcome(result: StudentPickResult | null): PickOutcome {
  if (!result) return { toast: "Xatolik. Birozdan keyin qayta bosing", note: null };
  switch (result.status) {
    case "done":
      return { toast: "Qabul qilindi", note: `✅ Qabul qilindi: ${where(result.group)}` };
    case "already":
      return { toast: "Avval qabul qilingan", note: `ℹ️ Avval qabul qilingan: ${where(result.group)}` };
    case "missing":
      return { toast: "Oʻquvchi yoki guruh topilmadi", note: null };
    case "forbidden":
      return { toast: "Bu tugma faqat ustoz va yordamchi uchun", note: null };
  }
}

/** Guruh tugmalari olib tashlanadi, havola tugmalari ("Panelni ochish") qoladi */
export function linkRowsOnly(markup?: InlineKeyboardMarkup): InlineKeyboardButton[][] {
  return (markup?.inline_keyboard ?? [])
    .map((row) => row.filter((b) => "url" in b || "web_app" in b))
    .filter((row) => row.length > 0);
}

/**
 * Xabar matniga natija qatori qo'shiladi. Asl formatlash (qalin ism) entity sifatida saqlanadi:
 * matn oxiriga qo'shilgani uchun ularning o'rni (offset) o'zgarmaydi.
 */
export function withNote(
  msg: { text?: string; entities?: MessageEntity[] },
  note: string,
): { text: string; entities: MessageEntity[] } {
  return { text: `${msg.text ?? ""}\n\n${note}`, entities: msg.entities ?? [] };
}
