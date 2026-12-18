import type { StudentWeeklyRow } from "@samarqand/shared";
import { CalendarCheck } from "lucide-react";
import { formatStamp, timeLeft } from "../../lib/time";
import { TestRow } from "../practice/TestRow";

/** Qatordagi holat matni: o'quvchi nima qilishi kerakligini aytadi */
function stateText(t: StudentWeeklyRow, now: Date): string {
  if (t.status === "UPCOMING") return `Ochiladi: ${formatStamp(t.opensAt)}`;
  if (t.status === "CLOSED")
    return t.my.started
      ? `Natija: ${t.my.score ?? 0}/${t.questionCount}`
      : `Ishlanmagan · 0/${t.questionCount}`;
  if (t.my.submitted) return `Topshirildi · natija ${formatStamp(t.closesAt)} dan keyin`;
  return `${t.my.started ? "Davom ettiring" : "Ochiq"} · ${timeLeft(t.closesAt, now)} qoldi`;
}

export function WeeklyRow({ t, now }: { t: StudentWeeklyRow; now: Date }) {
  // Ochilmagan yoki ishlanmay yopilgan testda ochiladigan narsa yo'q
  const closed = t.status === "UPCOMING" || (t.status === "CLOSED" && !t.my.started);
  return (
    <TestRow
      to={closed ? undefined : `/weekly/${t.id}`}
      testId="weekly-row"
      icon={<CalendarCheck size={22} aria-hidden />}
      title={t.title}
      sub={stateText(t, now)}
    />
  );
}
