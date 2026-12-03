/** O'zbek lotinidagi apostrof yozilishlari: oʻ/gʻ (U+02BB), oddiy ', ‘ ’, ʼ va ` */
const APOSTROPHES = ["ʻ", "'", "‘", "’", "ʼ", "`"] as const;
const APOS = "[ʻ'‘’ʼ`]";
const HAS_APOS = new RegExp(APOS);
const ALL_APOS = new RegExp(APOS, "g");

/** Qidiruvda ko'pi bilan shuncha so'z hisobga olinadi */
const MAX_WORDS = 5;

export type SearchQuery = { kind: "phone"; digits: string } | { kind: "words"; words: string[][] };

/**
 * T-246: o'quvchi qidiruvi. Faqat raqam (bo'sh joy, +, -, qavs bilan) bo'lsa telefon bo'yicha.
 * Aks holda so'zlarga bo'linadi: har so'z ismning istalgan joyida bo'lishi kifoya, tartib muhim emas
 * ("Aziz Karimov" = "Karimov Aziz"). Apostrofli so'z har xil apostrof yozilishlari bilan qidiriladi.
 */
export function parseSearch(q: string): SearchQuery | null {
  const text = q.trim();
  if (!text) return null;
  if (/^[\d\s+()-]+$/.test(text)) return { kind: "phone", digits: text.replace(/\D/g, "") };
  const words = text
    .split(/\s+/)
    .slice(0, MAX_WORDS)
    .map((w) => (HAS_APOS.test(w) ? APOSTROPHES.map((a) => w.replace(ALL_APOS, a)) : [w]));
  return { kind: "words", words };
}
