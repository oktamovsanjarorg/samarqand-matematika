import { ATTENDANCE_LABELS, type AttendanceStatus, type ChildSummary } from "@samarqand/shared";
import { Check, Clock, X } from "lucide-react";
import { formatDay } from "../../lib/me";
import { WEEKDAYS } from "./growth";

const STATUS = {
  PRESENT: { Icon: Check, tone: "text-success" },
  LATE: { Icon: Clock, tone: "text-accent" },
  ABSENT: { Icon: X, tone: "text-danger" },
} as const satisfies Record<AttendanceStatus, object>;

const weekday = (date: string) => WEEKDAYS[(new Date(date).getUTCDay() + 6) % 7];

/** T-303: 30 kunlik davomat: sanoq va har dars kuni o'z qatorida (eng yangisi birinchi) */
export function ChildAttendance({ s }: { s: ChildSummary }) {
  const n = (st: AttendanceStatus) => s.attendance.filter((a) => a.status === st).length;
  const days = [...s.attendance].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="card py-3" data-testid="child-attendance">
      {days.length === 0 ? (
        <p className="text-sm text-hint">Davomat hali belgilanmagan</p>
      ) : (
        <>
          <h3 className="pb-2 font-bold">
            Oxirgi 30 kun: keldi {n("PRESENT")}, kechikdi {n("LATE")}, kelmadi {n("ABSENT")}
          </h3>
          <ul className="divide-y divide-hint/10 text-sm">
            {days.map((a, i) => {
              const v = STATUS[a.status];
              return (
                <li key={`${a.date}-${i}`} className="flex min-h-11 items-center gap-3">
                  <span className="w-10 font-bold">{weekday(a.date)}</span>
                  <span className="flex-1 tabular-nums text-hint">{formatDay(a.date)}</span>
                  <span className={`flex items-center gap-1.5 font-bold ${v.tone}`}>
                    <v.Icon size={16} strokeWidth={2.5} aria-hidden /> {ATTENDANCE_LABELS[a.status]}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
