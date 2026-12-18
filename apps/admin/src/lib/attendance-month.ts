import { ATTENDANCE_STATUSES, type AttendanceMonth, type AttendanceStatus } from "@samarqand/shared";

type Row = AttendanceMonth["rows"][number];

const countsOf = (marks: Row["marks"]): Row["counts"] =>
  Object.fromEntries(
    ATTENDANCE_STATUSES.map((s) => [s, Object.values(marks).filter((m) => m === s).length]),
  ) as Row["counts"];

/**
 * Oylik jadvalda bitta katakni darhol yangilash (server javobini kutmasdan): belgi qo'yiladi yoki
 * (`null`) olib tashlanadi, o'quvchining jami sonlari qayta hisoblanadi. Boshqa guruhdagi belgi
 * (`elsewhere`) bu katakda bo'lsa o'zgarmaydi: u avvalgi guruhniki
 */
export function applyMonthMark(
  m: AttendanceMonth,
  userId: string,
  date: string,
  status: AttendanceStatus | null,
): AttendanceMonth {
  const rows = m.rows.map((r) => {
    if (r.userId !== userId || r.elsewhere?.[date]) return r;
    const { [date]: _old, ...rest } = r.marks;
    const marks = status ? { ...rest, [date]: status } : rest;
    return { ...r, marks, counts: countsOf(marks) };
  });
  return { ...m, rows };
}

/** Saqlanmagan o'zgarishlar: "userId|sana" → yangi holat (`null` — belgini olib tashlash) */
export type MonthDraft = Record<string, AttendanceStatus | null>;
export const cellKey = (userId: string, date: string) => `${userId}|${date}`;

/** Jadvalga qoralamani qo'llash: ekranda ko'rinadigan holat (server o'zgarmaydi) */
export function applyDraft(m: AttendanceMonth, draft: MonthDraft): AttendanceMonth {
  return Object.entries(draft).reduce((acc, [key, status]) => {
    const [userId = "", date = ""] = key.split("|");
    return applyMonthMark(acc, userId, date, status);
  }, m);
}

/** Serverdagi (qoralamasiz) holat: qoralama shunga qaytsa, o'zgarish hisoblanmaydi */
export const savedStatus = (m: AttendanceMonth, userId: string, date: string) =>
  m.rows.find((r) => r.userId === userId)?.marks[date] ?? null;

/** Bitta katakni qoralamaga yozish; serverdagi holatga teng bo'lsa qoralamadan olib tashlanadi */
export function setDraftMark(
  m: AttendanceMonth,
  draft: MonthDraft,
  c: { userId: string; date: string; status: AttendanceStatus | null },
): MonthDraft {
  const key = cellKey(c.userId, c.date);
  const { [key]: _old, ...rest } = draft;
  return c.status === savedStatus(m, c.userId, c.date) ? rest : { ...rest, [key]: c.status };
}

/** Saqlash so'rovi uchun ro'yxat */
export const draftToChanges = (draft: MonthDraft) =>
  Object.entries(draft).map(([key, status]) => {
    const [userId = "", date = ""] = key.split("|");
    return { userId, date, status };
  });
