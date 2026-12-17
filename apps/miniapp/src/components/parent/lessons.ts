import type { AttendanceStatus, ChildDayMark, ChildPeriod, HomeworkStatus } from "@samarqand/shared";

/** Davomat bo'limidagi filtr (T-352) */
export const LESSON_FILTERS = [
  { id: "all", label: "Hammasi", match: () => true },
  { id: "absent", label: "Kelmagan", match: (d: ChildDayMark) => d.status === "ABSENT" },
  { id: "notDone", label: "Vazifa qilmagan", match: (d: ChildDayMark) => d.homework === "NOT_DONE" },
  { id: "partial", label: "Vazifa chala", match: (d: ChildDayMark) => d.homework === "PARTIAL" },
] as const;
export type LessonFilter = (typeof LESSON_FILTERS)[number]["id"];

/** Oxirgi n kun darslari (bugun ham kiradi), yangisi birinchi */
export function recentLessons(days: ChildDayMark[], today: string, n = 30): ChildDayMark[] {
  const from = new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10);
  return days.filter((d) => d.date >= from).sort((a, b) => b.date.localeCompare(a.date));
}

const CAME: Record<AttendanceStatus, string> = {
  PRESENT: "Darsga keldi",
  LATE: "Darsga kechikdi",
  ABSENT: "Darsga kelmadi",
};
const HOMEWORK: Record<HomeworkStatus, string> = {
  DONE: "vazifa qilingan",
  PARTIAL: "vazifa chala",
  NOT_DONE: "vazifa qilinmagan",
};

/** "Bugun bordimi" javobi bitta gapda. Kelmagan kunda vazifa aytilmaydi */
export const lessonSentence = (d: Pick<ChildDayMark, "status" | "homework">) =>
  d.status !== "ABSENT" && d.homework ? `${CAME[d.status]}, ${HOMEWORK[d.homework]}` : CAME[d.status];

/** Bir oy darslari, eskidan yangiga. Kechikkan ham "keldi"; belgilanmagan vazifa "qilmagan" emas */
export function monthLessons(days: ChildDayMark[], today: string) {
  const month = today.slice(0, 7);
  const rows = days.filter((d) => d.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
  const count = (match: (d: ChildDayMark) => boolean) => rows.filter(match).length;
  return {
    rows,
    came: count((d) => d.status !== "ABSENT"),
    late: count((d) => d.status === "LATE"),
    homeworkMarked: count((d) => d.homework !== null),
    homeworkDone: count((d) => d.homework === "DONE"),
  };
}

export interface MonthFact {
  label: string;
  value: string;
}

/** Butun davr yakuni (T-355). Chala va bajarilmagan vazifa faqat bo'lsa chiqadi */
export function totalFacts(p: ChildPeriod): MonthFact[] {
  const { done, partial, notDone } = p.homework;
  const homework = done + partial + notDone;
  const times = (label: string, n: number) => ({ label, value: `${n} marta` });
  return [
    times("Keldi", p.attendance.came - p.attendance.late),
    times("Kechikdi", p.attendance.late),
    times("Kelmadi", p.attendance.absent),
    { label: "Vazifa bajarilgan", value: homework ? `${homework} tadan ${done} ta` : "Belgilanmagan" },
    ...(partial ? [times("Vazifa chala", partial)] : []),
    ...(notDone ? [times("Vazifa bajarilmagan", notDone)] : []),
    { label: "Topshirgan testlari", value: `${p.tests} ta` },
  ];
}
