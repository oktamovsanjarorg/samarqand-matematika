import type { CsvCell } from "@samarqand/shared";

/** Toshkent vaqti, Excel tushunadigan ko'rinishda: 2026-11-21 20:13 */
export const csvTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Tashkent" }).slice(0, 16) : null;

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Fayl nomi: test nomidan, xavfli belgilarsiz */
const fileName = (title: string) => `${title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "natijalar"}.xlsx`;

/**
 * Jadvalni Excel (.xlsx) qilib brauzerda yasab yuklab beradi (T-076, T-154): server ishtirok etmaydi.
 * Birinchi qator sarlavha. intro berilsa hisobot ko'rinishi: tepada nom va izoh, chegarali jadval (T-286).
 * Yozuvchi kod faqat bosilganda yuklanadi.
 */
export function downloadExcel(title: string, rows: CsvCell[][], intro?: string[]) {
  void import("./xlsx").then(({ writeXlsx }) => {
    const data = writeXlsx(rows, title, intro ? { intro } : undefined);
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type: XLSX_MIME }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName(title);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

/** Telefon matn bo'lib qolsin (Excel uzun sonni 9,98E+11 qilib yubormasin): 998 90 123 45 67 */
export const csvPhone = (p: string | null) =>
  p ? p.replace(/^\+?(\d{3})(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5") : null;
