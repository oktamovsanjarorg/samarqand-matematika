import type { QuickAttachResult, QuickTarget } from "@samarqand/shared";
import type { InlineKeyboardButton } from "grammy/types";

/** T-342: "Qaysi testga biriktiray?" xabari matnlari va tugmalari (sof funksiyalar) */

export const QA_PREFIX = "qa:";
export const NO_QUICK_TESTS =
  "Hali tez test yoʻq. Avval panelda test yarating (nom va savollar soni), keyin shu yerga yuboring.";
export const PDF_HINT =
  "PDF faylni panelda yuklang: u yerda sahifalar rasmga aylantiriladi. Botga esa sahifalarni rasm qilib yuborish mumkin.";
export const IMAGES_ONLY = "Testga faqat rasm (JPG, PNG, WEBP) yoki PDF biriktiriladi.";

export type AttachPayload =
  { kind: "key"; text: string; answers: number } | { kind: "pages"; fileIds: string[] };

/** Savollar soni kalitdagi javoblar soniga teng testlar birinchi (tartib saqlanadi) */
export function orderTargets(tests: QuickTarget[], p: AttachPayload): QuickTarget[] {
  if (p.kind !== "key") return tests;
  const fits = (t: QuickTarget) => t.questionCount === p.answers;
  return [...tests.filter(fits), ...tests.filter((t) => !fits(t))];
}

export function menuText(p: AttachPayload, pdfSkipped = false): string {
  const what =
    p.kind === "key"
      ? `🔑 Kalit: ${p.answers} ta javob.`
      : `🖼 ${p.fileIds.length} ta rasm: test oxiriga sahifa boʻlib qoʻshiladi.`;
  return `${what}${pdfSkipped ? `\n${PDF_HINT}` : ""}\n\nQaysi testga biriktiray?`;
}

function label(t: QuickTarget, p: AttachPayload): string {
  const title = t.title.length > 36 ? `${t.title.slice(0, 35)}…` : t.title;
  const info = p.kind === "key" ? `${t.questionCount} savol` : `${t.pageCount} sahifa`;
  const mark = p.kind === "key" && t.questionCount === p.answers ? "🎯 " : "📝 ";
  return `${mark}${title} · ${info}`;
}

/** Har test alohida qatorda, oxirida "Bekor qilish". callback_data: qa:<token>:<tartib raqami> */
export function menuKeyboard(
  token: string,
  tests: QuickTarget[],
  p: AttachPayload,
): InlineKeyboardButton[][] {
  return [
    ...tests.map((t, i) => [{ text: label(t, p), callback_data: `${QA_PREFIX}${token}:${i}` }]),
    [{ text: "✖️ Bekor qilish", callback_data: `${QA_PREFIX}${token}:x` }],
  ];
}

/** qa:<token>:<i|x> → tanlov; noto'g'ri bo'lsa null */
export function parsePick(data: string): { token: string; index: number | null } | null {
  const m = /^qa:([A-Za-z0-9_-]{6,16}):(\d{1,2}|x)$/.exec(data);
  if (!m?.[1] || !m[2]) return null;
  return { token: m[1], index: m[2] === "x" ? null : Number(m[2]) };
}

export interface AttachOutcome {
  toast: string;
  /** Xabar oxiriga qo'shiladi, tugmalar olib tashlanadi; null: xabar o'zgarmaydi (boshqa testni tanlash mumkin) */
  note: string | null;
  /** Alohida javob (masalan kalit xatolari) */
  reply?: string;
}

/** result null: API javob bermadi */
export function attachOutcome(r: QuickAttachResult | null): AttachOutcome {
  if (!r) return { toast: "Xatolik. Birozdan keyin qayta bosing", note: null };
  switch (r.status) {
    case "key":
      return {
        toast: "Kalit saqlandi",
        note: `✅ Kalit saqlandi: «${r.title}»${r.regraded ? `. ${r.regraded} ta natija qayta baholandi` : ""}`,
      };
    case "pages":
      return {
        toast: "Sahifalar qoʻshildi",
        note: `✅ «${r.title}»: ${r.added} ta sahifa qoʻshildi, jami ${r.pageCount} ta${r.failed ? `. ⚠️ ${r.failed} ta rasmni olib boʻlmadi` : ""}`,
      };
    case "invalid":
      return {
        toast: "Saqlanmadi",
        note: null,
        reply: `⚠️ «${r.title}»ga saqlanmadi:\n${r.errors.map((e) => `• ${e}`).join("\n")}`,
      };
    case "missing":
      return { toast: "Test topilmadi: oʻchirilgan boʻlishi mumkin", note: null };
    case "forbidden":
      return { toast: "Faqat ustoz va «Testlar» huquqli yordamchi uchun", note: null };
  }
}
