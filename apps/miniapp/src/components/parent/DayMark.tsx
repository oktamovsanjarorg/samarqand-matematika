import {
  ATTENDANCE_LABELS,
  type AttendanceStatus,
  type ChildDayMark,
  type HomeworkStatus,
} from "@samarqand/shared";
import { Check, Clock, X } from "lucide-react";

export const STATUS = {
  PRESENT: { Icon: Check, tone: "text-success", cell: "bg-success/10" },
  LATE: { Icon: Clock, tone: "text-accent", cell: "bg-accent/10" },
  ABSENT: { Icon: X, tone: "text-danger", cell: "bg-danger/10" },
} as const satisfies Record<AttendanceStatus, object>;

const HOMEWORK: Record<HomeworkStatus, { text: string; tone: string }> = {
  DONE: { text: "Vazifa bajarilgan", tone: "text-hint" },
  PARTIAL: { text: "Vazifa chala", tone: "text-accent" },
  NOT_DONE: { text: "Vazifa bajarilmagan", tone: "text-danger" },
};

/** Bir dars: keldi-kelmadi, uy vazifasi va ustoz izohi (T-350, T-352) */
export function DayMark({ m }: { m: ChildDayMark }) {
  const s = STATUS[m.status];
  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <span className={`flex items-center gap-1.5 font-bold ${s.tone}`}>
          <s.Icon size={16} strokeWidth={2.5} aria-hidden /> {ATTENDANCE_LABELS[m.status]}
        </span>
        {m.homework && <span className={HOMEWORK[m.homework].tone}>{HOMEWORK[m.homework].text}</span>}
      </div>
      {m.note && <p className="text-hint">Ustoz izohi: {m.note}</p>}
    </div>
  );
}
