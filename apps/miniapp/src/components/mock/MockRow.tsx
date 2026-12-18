import type { StudentMockRow } from "@samarqand/shared";
import { ClipboardList } from "lucide-react";
import { formatStamp, timeLeft } from "../../lib/time";
import { TestRow } from "../practice/TestRow";

function stateText(t: StudentMockRow, now: Date): string {
  if (t.status === "UPCOMING") return `Ochiladi: ${formatStamp(t.opensAt)} · ${t.durationMin} daqiqa`;
  if (t.status === "CLOSED")
    return t.my.started
      ? `Natija: ${t.my.scaled ?? 0}${t.my.grade ? ` · ${t.my.grade}` : ""}`
      : "Ishlanmagan";
  if (t.my.submitted) return `Topshirildi · natija ${formatStamp(t.closesAt)} dan keyin`;
  if (t.my.started) return "Davom ettiring";
  return `${t.questionCount} savol · ${t.durationMin} daqiqa · ${timeLeft(t.closesAt, now)} ichida boshlang`;
}

export function MockRow({ t, now }: { t: StudentMockRow; now: Date }) {
  const closed = t.status === "UPCOMING" || (t.status === "CLOSED" && !t.my.started);
  return (
    <TestRow
      to={closed ? undefined : `/mocks/${t.id}`}
      testId="mock-row"
      icon={<ClipboardList size={22} aria-hidden />}
      title={t.title}
      sub={stateText(t, now)}
    />
  );
}
