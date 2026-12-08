/**
 * T-320: ro'yxatlarni brauzerda saralash. Matn o'zbekcha solishtiriladi: katta-kichik harf va apostrof
 * yozilishi (ʻ ' ‘ ’ ʼ `) farq qilmaydi, ichidagi raqamlar son bo'yicha ("9-guruh" < "10-guruh").
 * Qiymati yo'q qatorlar (telefon, obuna, ball yo'q) yo'nalishdan qat'i nazar doim pastda turadi.
 */

export type SortDir = "asc" | "desc";
export type SortValue = string | number | boolean | null | undefined;

export interface SortOption<T> {
  id: string;
  label: string;
  value: (row: T) => SortValue;
  /** Variant tanlanganda dastlabki yo'nalish (masalan sana uchun "desc": eng yangisi tepada) */
  dir: SortDir;
  /** Serverdagi tartib (masalan shubhalilar birinchi): saralanmaydi, yo'nalish tugmasi ko'rinmaydi */
  keep?: boolean;
}

/** Serverdan kelgan tartibni saqlaydigan variant */
export const keepOrder = <T>(label: string): SortOption<T> => ({
  id: "default",
  label,
  value: () => null,
  dir: "asc",
  keep: true,
});

const APOS = /[ʻ'‘’ʼ`]/g;
const collator = new Intl.Collator("uz", { sensitivity: "base", numeric: true });

/** Ikki matnni o'zbekcha solishtirish (apostrofsiz, harf katta-kichikligi hisobga olinmaydi) */
export function compareText(a: string, b: string): number {
  return collator.compare(a.replace(APOS, "").trim(), b.replace(APOS, "").trim());
}

const missing = (v: SortValue): v is null | undefined | "" => v === null || v === undefined || v === "";

function compareValues(a: SortValue, b: SortValue): number {
  if (typeof a === "string" && typeof b === "string") return compareText(a, b);
  return Number(a) - Number(b);
}

/** Saralangan nusxa qaytaradi; teng qiymatlilar asl tartibida qoladi */
export function sortRows<T>(rows: readonly T[], value: (row: T) => SortValue, dir: SortDir): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i, v: value(row) }))
    .sort((x, y) => {
      const mx = missing(x.v);
      const my = missing(y.v);
      if (mx || my) return mx === my ? x.i - y.i : mx ? 1 : -1;
      return sign * compareValues(x.v, y.v) || x.i - y.i;
    })
    .map((x) => x.row);
}

/** ISO sana matnini songa aylantiradi (sana bo'yicha saralash uchun) */
export const time = (iso: string | null | undefined): number | null => (iso ? Date.parse(iso) : null);

/** URL/xotiradagi "id" yoki "id.desc" ko'rinishini variant va yo'nalishga ajratadi */
export function parseSort<T>(
  raw: string | null | undefined,
  options: readonly SortOption<T>[],
): { option: SortOption<T>; dir: SortDir } | null {
  if (!raw) return null;
  const [id, d] = raw.split(".");
  const option = options.find((o) => o.id === id);
  if (!option) return null;
  return { option, dir: d === "asc" || d === "desc" ? d : option.dir };
}

export const formatSort = (id: string, dir: SortDir): string => `${id}.${dir}`;
