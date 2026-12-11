/**
 * Davomat konstantalari. Zod'siz alohida modul (T-365, T-172 dagi kabi): birinchi ekran faqat shularni ishlatadi va
 * zod kutubxonasi asosiy faylga tushmaydi.
 */
/** Ustoz ro'yxati tartibida (T-223): keldi, kelmadi, kechikdi. "Sababli" yo'q: sababi izohga yoziladi */
export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LATE"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_LABELS = {
  PRESENT: "Keldi",
  ABSENT: "Kelmadi",
  LATE: "Kechikdi",
} as const satisfies Record<AttendanceStatus, string>;

/** Uy vazifasi (T-219, BR-G02): faqat kelgan (keldi, kechikdi) o'quvchiga */
export const HOMEWORK_STATUSES = ["DONE", "NOT_DONE", "PARTIAL"] as const;
export type HomeworkStatus = (typeof HOMEWORK_STATUSES)[number];

export const HOMEWORK_LABELS = {
  DONE: "Bajarilgan",
  NOT_DONE: "Bajarilmagan",
  PARTIAL: "Chala bajarilgan",
} as const satisfies Record<HomeworkStatus, string>;

/** Uy vazifasi so'raladigan holatlar: o'quvchi darsda bo'lgan */
export const CAME_STATUSES: readonly AttendanceStatus[] = ["PRESENT", "LATE"];

/** BR-G03 (T-242): xabar faqat bugungi va kechagi belgiga boradi; eski kunlar jim saqlanadi */
export const NOTICE_DAYS_BACK = 1;

/** Shu sanadagi belgi o'quvchi va ota-onaga xabar qilinadimi. Sanalar "YYYY-MM-DD", today Toshkent bo'yicha */
export function attendanceNotifies(date: string, today: string): boolean {
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000;
  return days <= NOTICE_DAYS_BACK;
}
