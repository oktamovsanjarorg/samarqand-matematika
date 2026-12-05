/**
 * Guruh jadvali (T-269): ustoz erkin yozadi ("Du/Chor/Ju 14:00", "Seshanba, Payshanba, Shanba 14:00",
 * "Se/Pay/Shan/08:30"). Tizim undan dars kunlari va vaqtini ajratadi: davomat eslatmasi (T-270) shunga qaraydi.
 * Ona tili loyihasidagi parser asosida.
 */

/** 0 = yakshanba ... 6 = shanba (Date.getUTCDay bilan bir xil) */
export const WEEKDAY_NAMES = [
  "yakshanba",
  "dushanba",
  "seshanba",
  "chorshanba",
  "payshanba",
  "juma",
  "shanba",
];

const DAY_PREFIX: [string, number][] = [
  ["yak", 0],
  ["du", 1],
  ["se", 2],
  ["ch", 3],
  ["pa", 4],
  ["ju", 5],
  ["sh", 6],
];

const CYRILLIC: Record<string, string> = Object.fromEntries(
  "а:a б:b в:v г:g ғ:g д:d е:e ё:yo ж:j з:z и:i й:y к:k қ:q л:l м:m н:n о:o п:p р:r с:s т:t у:u ў:o ф:f х:x ҳ:h ч:ch ш:sh ъ: ь: э:e ю:yu я:ya"
    .split(" ")
    .map((x) => x.split(":") as [string, string]),
);
const toLatin = (s: string) => s.replace(/[Ѐ-ӿ]/g, (c) => CYRILLIC[c] ?? c);

const ODD_DAYS = [1, 3, 5];
const EVEN_DAYS = [2, 4, 6];

/** "Du-Shan", "Dushanbadan jumagacha": hafta oralig'i bo'lsa kunlari, oddiy ro'yxat bo'lsa null */
function rangeDays(text: string, found: number[]): number[] | null {
  if (found.length !== 2) return null;
  const [from = 0, to = 0] = found;
  const spoken = /[a-z]dan\b.*[a-z]gacha\b/.test(text);
  // "Se-Pay" odatda ikki alohida kun. Tire faqat dushanbadan juma/shanba/yakshanbagacha bo'lsa oraliq
  const dashed = from === 1 && [5, 6, 0].includes(to) && /[a-z]\s*[-–—]\s*[a-z]/.test(text);
  if (!spoken && !dashed) return null;
  const length = ((to - from + 7) % 7) + 1;
  return Array.from({ length }, (_, i) => (from + i) % 7);
}

export interface ParsedSchedule {
  /** Dars kunlari (0..6); tushunilmasa null */
  days: number[] | null;
  /** Boshlanish vaqti, kun boshidan daqiqa; yozilmagan bo'lsa null */
  minutes: number | null;
}

/** Jadval matnidan kunlar va vaqt. Toq kunlar = du/chor/ju, juft = se/pay/shan, "har kuni", kirillcha ham */
export function parseSchedule(schedule: string | null | undefined): ParsedSchedule {
  if (!schedule) return { days: null, minutes: null };
  const t = /(\d{1,2})[:.](\d{2})/.exec(schedule);
  const minutes = t ? Number(t[1]) * 60 + Number(t[2]) : null;
  const text = toLatin(schedule.toLowerCase()).replace(/[ʻʼ'`’‘]/g, "");
  if (/har\s*kun/.test(text)) return { days: [0, 1, 2, 3, 4, 5, 6], minutes };
  const found: number[] = [];
  const days = new Set<number>();
  for (const w of text.split(/[^a-z]+/).filter(Boolean)) {
    // "juft" "ju" (juma) bilan boshlanadi, shuning uchun kun nomlaridan oldin tekshiriladi
    if (w.startsWith("juft")) EVEN_DAYS.forEach((d) => days.add(d));
    else if (w.startsWith("toq")) ODD_DAYS.forEach((d) => days.add(d));
    else {
      const hit = DAY_PREFIX.find(([p]) => w.startsWith(p));
      if (hit) found.push(hit[1]);
    }
  }
  (rangeDays(text, found) ?? found).forEach((d) => days.add(d));
  return { days: days.size ? [...days].sort((a, b) => a - b) : null, minutes };
}

const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Jadvalni tizim qanday tushungani (guruh formasi va sarlavhasida). ok=false: davomat eslatilmaydi */
export function scheduleHint(schedule: string | null | undefined): { ok: boolean; text: string } {
  if (!schedule?.trim()) return { ok: false, text: "Jadval yozilmasa, davomat olinmagani eslatilmaydi" };
  const { days, minutes } = parseSchedule(schedule);
  if (!days) return { ok: false, text: "Kunlar tushunilmadi: davomat olinmagani eslatilmaydi" };
  // Hafta dushanbadan boshlanadi, yakshanba (0) oxirida
  const week = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const names = week.length === 7 ? "har kuni" : week.map((d) => WEEKDAY_NAMES[d]).join(", ");
  return { ok: true, text: `Dars kunlari: ${names}${minutes === null ? "" : ` · ${hhmm(minutes)}`}` };
}
