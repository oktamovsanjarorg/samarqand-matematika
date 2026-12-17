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
