/**
 * Tez test kaliti (T-332, utest `01 §4`): ustoz kalitni istalgan ko'rinishda yozadi, biz harflarga ajratamiz.
 * "abcd", "a b c d", "1-a, 2-b", "1a 2b", "1) A", kirillcha "а б в г", "1234" (hammasi raqam bo'lsa).
 * Kirill harflar alifbo o'rni bo'yicha: а б в г д е → a b c d e f (в — uchinchi harf, ya'ni c).
 */
const CYRILLIC = "абвгде";
const LATIN = "abcdef";

/** Bitta belgi → a..f; tanilmasa null. Raqam (1..6) ham harf deb olinadi */
export function normalizeLetter(ch: string): string | null {
  const c = ch.normalize("NFKC").toLowerCase();
  if (LATIN.includes(c) && c.length === 1) return c;
  const cyr = CYRILLIC.indexOf(c);
  if (cyr >= 0 && c.length === 1) return LATIN[cyr] ?? null;
  if (/^[1-6]$/.test(c)) return LATIN[Number(c) - 1] ?? null;
  return null;
}

/** O'quvchi javobi uchun ham: "B", "б", "2" → "b"; bo'sh yoki "-" → null */
export function normalizeChoice(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  return v.length === 1 ? normalizeLetter(v) : null;
}

export interface ParsedKey {
  /** count uzunlikda; null = shu savol kalitda yo'q */
  letters: (string | null)[];
  errors: string[];
}

const NUMBERED = /(\d{1,3})\s*[-–.):]?\s*([a-fа-еA-FА-Е])(?![a-zа-я])/giu;

function numbered(text: string, count: number): (string | null)[] | null {
  // Hammasi raqam ("1234") — bu harflar ketma-ketligi, raqamlangan emas
  if (/^[\d\s,;.]+$/.test(text)) return null;
  const hits = [...text.matchAll(NUMBERED)];
  if (hits.length === 0) return null;
  const out: (string | null)[] = Array.from({ length: count }, () => null);
  for (const m of hits) {
    const q = Number(m[1]);
    if (q >= 1 && q <= count) out[q - 1] = normalizeLetter(m[2] ?? "");
  }
  return out;
}

function sequential(text: string): (string | null)[] {
  const chars = [...text.replace(/[\s,;.|/]+/g, "")];
  const allDigits = chars.length > 0 && chars.every((c) => /\d/.test(c));
  return chars.map((c) =>
    /\d/.test(c) && !allDigits ? null : c === "-" || c === "_" ? null : normalizeLetter(c),
  );
}

/** "89, 90" yoki "12–20" kabi qisqa ro'yxat */
export function rangeText(nums: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < nums.length; i++) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === (nums[j] as number) + 1) j++;
    parts.push(j > i + 1 ? `${nums[i]}–${nums[j]}` : j === i + 1 ? `${nums[i]}, ${nums[j]}` : `${nums[i]}`);
    i = j;
  }
  return parts.join(", ");
}

/**
 * Variantli savollar kaliti. count: shu bo'limdagi savollar soni, options: variantlar soni (4 → a..d).
 * Xatolar aniq: qaysi raqamlar yetishmaydi, qaysi savolda chegaradan tashqari harf (BR-QT06).
 */
export function parseChoiceKey(text: string, count: number, options = 4): ParsedKey {
  const t = text.normalize("NFKC").trim();
  const raw = numbered(t, count) ?? sequential(t);
  const errors: string[] = [];
  if (raw.length > count) errors.push(`Kalitda ${raw.length} ta javob bor, savollar soni ${count} ta`);
  const letters = Array.from({ length: count }, (_, i) => raw[i] ?? null);
  const max = LATIN[options - 1] ?? "d";
  const outside = letters.flatMap((l, i) => (l && l > max ? [i + 1] : []));
  if (outside.length)
    errors.push(`${rangeText(outside)}-savolda variantlar sonidan tashqari harf (a–${max})`);
  const missing = letters.flatMap((l, i) => (l ? [] : [i + 1]));
  if (t && missing.length) errors.push(`${rangeText(missing)}-savol javobi yoʻq`);
  return { letters: letters.map((l) => (l && l <= max ? l : null)), errors };
}
