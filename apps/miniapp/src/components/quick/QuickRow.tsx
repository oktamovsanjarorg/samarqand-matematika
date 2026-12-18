import type { StudentQuickRow } from "@samarqand/shared";
import { CheckCircle2, ClipboardList, Clock, Lock } from "lucide-react";
import { formatStamp } from "../../lib/time";
import { TestRow } from "../practice/TestRow";

function status(t: StudentQuickRow): string {
  if (t.attempt?.submitted)
    return t.attempt.score !== null
      ? `Topshirildi · ${String(t.attempt.score).replace(".", ",")} ball`
      : "Topshirildi";
  if (t.attempt) return "Davom ettirish";
  if (t.window === "upcoming" && t.opensAt) return `Ochiladi: ${formatStamp(t.opensAt)}`;
  if (t.window === "closed") return "Yopilgan";
  return t.closesAt ? `Ochiq · ${formatStamp(t.closesAt)} gacha` : "Ochiq";
}

function icon(t: StudentQuickRow) {
  if (t.attempt?.submitted) return CheckCircle2;
  if (t.window === "closed" && !t.attempt) return Lock;
  return t.window === "upcoming" ? Clock : ClipboardList;
}

export function QuickRow({ t }: { t: StudentQuickRow }) {
  const Icon = icon(t);
  return (
    <TestRow
      to={`/quick/${t.id}`}
      testId="quick-row"
      icon={<Icon size={22} aria-hidden />}
      title={t.title}
      sub={
        <>
          {t.questionCount} ta savol{t.durationMin ? ` · ${t.durationMin} daqiqa` : ""}
          <span className="block font-semibold text-brand">{status(t)}</span>
        </>
      }
    />
  );
}
