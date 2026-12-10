import type { ChildDayMark, ChildPeriod } from "@samarqand/shared";
import { dayMonth } from "./growth";

/** Darslar ro'yxati filtri (T-352) */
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

/** Uy vazifasi: faqat ustoz belgilagan darslar sanaladi, belgilanmagani "qilmagan" emas */
export function homeworkText(days: ChildDayMark[]): string {
  const marked = days.filter((d) => d.homework).length;
  if (!marked) return "Uy vazifasi hali belgilanmagan";
  const done = days.filter((d) => d.homework === "DONE").length;
  return `Uy vazifasi: ${marked} tadan ${done} tasini bajargan`;
}

export interface MonthFact {
  label: string;
  value: string;
  /** Aynan qaysi kunlar: "03.12, 08.12" */
  dates?: string;
}

/** Oy yakuni (T-352): sanoq va uning ostida kunlari (butun davrda sanasiz, T-355: ro'yxat juda uzun). Chala va bajarilmagan vazifa faqat bo'lsa chiqadi */
export function monthFacts(p: ChildPeriod, days: ChildDayMark[], withDates = true): MonthFact[] {
  const counted = (label: string, match: (d: ChildDayMark) => boolean): MonthFact => {
    const found = days.filter(match);
    return {
      label,
      value: `${found.length} marta`,
      ...(withDates && { dates: found.map((d) => dayMonth(d.date)).join(", ") }),
    };
  };
  const { done, partial, notDone } = p.homework;
  const homework = done + partial + notDone;
  return [
    { label: "Keldi", value: `${p.attendance.came - p.attendance.late} marta` },
    counted("Kechikdi", (d) => d.status === "LATE"),
    counted("Kelmadi", (d) => d.status === "ABSENT"),
    { label: "Vazifa bajarilgan", value: homework ? `${homework} tadan ${done} ta` : "Belgilanmagan" },
    ...(partial ? [counted("Vazifa chala", (d) => d.homework === "PARTIAL")] : []),
    ...(notDone ? [counted("Vazifa bajarilmagan", (d) => d.homework === "NOT_DONE")] : []),
    { label: "Topshirgan testlari", value: `${p.tests} ta` },
  ];
}
