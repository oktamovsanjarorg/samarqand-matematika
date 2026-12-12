import {
  CAME_STATUSES,
  type AttendanceSheet,
  type AttendanceStatus,
  type HomeworkStatus,
} from "@samarqand/shared";

/** Bitta o'quvchining belgisi: holat, uy vazifasi (faqat kelganda) va izoh (T-219) */
export interface MarkDraft {
  status: AttendanceStatus;
  homework: HomeworkStatus | null;
  note: string;
}
export type Draft = Record<string, MarkDraft>;

export const initialDraft = (sheet: AttendanceSheet): Draft =>
  Object.fromEntries(
    sheet.rows.flatMap((r) =>
      r.status ? [[r.userId, { status: r.status, homework: r.homework, note: r.note ?? "" }]] : [],
    ),
  );

/** Serverga: kelmaganda uy vazifasi yo'q, bo'sh izoh o'chiriladi */
const toMark = (userId: string, m: MarkDraft) => ({
  userId,
  status: m.status,
  homework: CAME_STATUSES.includes(m.status) ? m.homework : null,
  note: m.note.trim() || null,
});
type Mark = ReturnType<typeof toMark>;

const same = (a: Mark, b: Mark) => a.status === b.status && a.homework === b.homework && a.note === b.note;

/**
 * T-243: saqlanganidan farqi: yangi yoki o'zgargan belgilar va olib tashlanganlar.
 * T-253: har belgiga varaqda ko'rilgan updatedAt (since) qo'shiladi: oraliqda boshqa xodim o'zgartirsa server 409
 */
export function draftChanges(
  sheet: AttendanceSheet,
  draft: Draft,
): { marks: (Mark & { since: string | null })[]; removed: string[] } {
  const saved = initialDraft(sheet);
  const seen = new Map(sheet.rows.map((r) => [r.userId, r.updatedAt]));
  // T-377: qoralamada qolgan, endi varaqda yo'q o'quvchi (guruhdan chiqarilgan yoki boshqa guruhga o'tgan)
  // yuborilmaydi: aks holda butun saqlash "bu kuni guruhda emas" bilan rad etiladi
  const marks = Object.entries(draft)
    .filter(([id]) => seen.has(id))
    .map(([id, m]) => toMark(id, m))
    .filter((m) => {
      const s = saved[m.userId];
      return !s || !same(m, toMark(m.userId, s));
    })
    .map((m) => ({ ...m, since: seen.get(m.userId) ?? null }));
  const removed = Object.keys(saved).filter((id) => !draft[id]);
  return { marks, removed };
}
