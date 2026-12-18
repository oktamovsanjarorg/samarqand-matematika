import type { CsvCell } from "@samarqand/shared";
import { saveAndSend } from "./send-file";

/** Toshkent vaqti, Excel tushunadigan ko'rinishda: 2026-11-21 20:13 */
export const csvTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Tashkent" }).slice(0, 16) : null;

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Fayl nomi: test nomidan, xavfli belgilarsiz */
export const safeName = (title: string) => title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "natijalar";
const fileName = (title: string, ext = "xlsx") => `${safeName(title)}.${ext}`;

/**
 * Jadvalni Excel (.xlsx) qilib brauzerda yasab yuklab beradi (T-076, T-154) va Telegram'ga yuboradi (T-309).
 * Birinchi qator sarlavha. intro berilsa hisobot ko'rinishi: tepada nom va izoh, chegarali jadval (T-286).
 * Yozuvchi kod faqat bosilganda yuklanadi.
 */
export function downloadExcel(title: string, rows: CsvCell[][], intro?: string[]) {
  void import("./xlsx").then(({ writeXlsx }) => {
    const data = writeXlsx(rows, title, intro ? { intro } : undefined);
    saveAndSend(new Blob([data as BlobPart], { type: XLSX_MIME }), fileName(title));
  });
}

/**
 * T-389: jadvalni PDF qilib yuklab beradi va Telegram'ga yuboradi. Tepada nom (yoki intro qatorlari).
 * Yasovchi kod faqat bosilganda yuklanadi
 */
export function downloadPdf(title: string, rows: CsvCell[][], intro?: string[]) {
  void import("./pdf").then(async ({ tablePdf }) => {
    saveAndSend(await tablePdf(rows, intro ?? [title]), fileName(title, "pdf"));
  });
}

export type ExportFormat = "xlsx" | "pdf";

/** Bitta jadval: Excel yoki PDF */
export function downloadTable(format: ExportFormat, title: string, rows: CsvCell[][], intro?: string[]) {
  (format === "pdf" ? downloadPdf : downloadExcel)(title, rows, intro);
}

/** Telefon matn bo'lib qolsin (Excel uzun sonni 9,98E+11 qilib yubormasin): 998 90 123 45 67 */
export const csvPhone = (p: string | null) =>
  p ? p.replace(/^\+?(\d{3})(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5") : null;
