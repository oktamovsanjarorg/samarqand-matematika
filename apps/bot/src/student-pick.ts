import type { PendingStudentsResult, StudentMergeResult, StudentPickResult } from "@samarqand/shared";
import type {
  InlineKeyboardButton,
  InlineKeyboardMarkup,
  InputRichBlock,
  InputRichMessage,
  MessageEntity,
  RichMessage,
} from "grammy/types";

/** T-196: guruh tugmasi bosilgandan keyin: qisqa javob (toast) va xabar oxiriga qo'shiladigan qator */
export interface PickOutcome {
  toast: string;
  /** null: xabar o'zgarmaydi, tugmalar qoladi (masalan tarmoq xatosi, qayta bosish mumkin) */
  note: string | null;
}

const where = (group: string | null) => group ?? "guruhsiz";

/** result null: API javob bermadi */
export function pickOutcome(result: StudentPickResult | null): PickOutcome {
  if (!result) return { toast: "Xatolik. Birozdan keyin qayta bosing", note: null };
  switch (result.status) {
    case "done":
      return { toast: "Qabul qilindi", note: `✅ Qabul qilindi: ${where(result.group)}` };
    case "already":
      return { toast: "Avval qabul qilingan", note: `ℹ️ Avval qabul qilingan: ${where(result.group)}` };
    // T-251: guruhda ismi o'xshash qo'lda kiritilgan yozuv bor edi (BR-S10)
    case "merged":
      return { toast: "Birlashtirildi", note: `✅ Birlashtirildi: ${result.name} (${where(result.group)})` };
    case "missing":
      return { toast: "Oʻquvchi yoki guruh topilmadi", note: null };
    case "forbidden":
      return { toast: "Bu tugma faqat ustoz va yordamchi uchun", note: null };
  }
}

/** T-221: "Birlashtirish" tugmasi natijasi. result null: API javob bermadi */
export function mergeOutcome(result: StudentMergeResult | null): PickOutcome {
  if (!result) return { toast: "Xatolik. Birozdan keyin qayta bosing", note: null };
  switch (result.status) {
    case "done":
      return { toast: "Birlashtirildi", note: `✅ Birlashtirildi: ${result.name} (${where(result.group)})` };
    case "missing":
      return { toast: "Yozuv topilmadi: avval birlashtirilgan yoki oʻchirilgan", note: null };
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

/**
 * T-307: boy xabar (ustoz kartasi) oxiriga natija qatori. Telegram qaytargan bloklar yuboriladigan bloklar
 * bilan bir xil, faqat ro'yxat bandidagi `label` (Telegram o'zi qo'yadigan raqam yoki nuqta) olib tashlanadi
 */
export function withRichNote(rich: RichMessage, note: string): InputRichMessage {
  const blocks = JSON.parse(
    JSON.stringify(rich.blocks, (k: string, v: unknown) => (k === "label" ? undefined : v)),
  ) as InputRichBlock[];
  return { blocks: [...blocks, { type: "paragraph", text: { type: "bold", text: note } }] };
}

/** T-197: /yangi buyrug'iga javob (kartalar bundan oldin yuborilgan bo'ladi) */
export function pendingReply(result: PendingStudentsResult | null): string {
  if (!result) return "Hozir olib boʻlmadi, birozdan keyin urinib koʻring.";
  if (result.status === "forbidden") return "Bu buyruq faqat ustoz va yordamchilar uchun.";
  if (!result.total) return "Qabul kutayotgan oʻquvchi yoʻq.";
  if (result.sent < result.total)
    return `Qabul kutayotgan ${result.total} ta oʻquvchidan eng eskilari (${result.sent} ta) yuqorida. Ularni tanlagach, /yangi ni yana bosing.`;
  return `Qabul kutayotgan ${result.total} ta oʻquvchi yuqorida. Har biriga guruhini tanlang.`;
}
