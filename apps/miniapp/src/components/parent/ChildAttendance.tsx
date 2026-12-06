import { ATTENDANCE_LABELS, type ChildSummary } from "@samarqand/shared";
import { formatDay } from "../../lib/me";

const CHIP = {
  PRESENT: "bg-success/15 text-success",
  LATE: "bg-accent/15 text-accent",
  ABSENT: "bg-danger/15 text-danger",
} as const;

/** T-303: davomat: guruh, 30 kunlik sanoq va har dars kuni rangli belgi bilan (eng yangisi birinchi) */
export function ChildAttendance({ s }: { s: ChildSummary }) {
  const n = (st: string) => s.attendance.filter((a) => a.status === st).length;
  const days = [...s.attendance].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="space-y-3" data-testid="child-attendance">
      <p className="text-sm">
        <span className="font-bold">{s.group ? s.group.name : "Guruhga biriktirilmagan"}</span>
        {s.group?.schedule && <span className="text-hint"> — {s.group.schedule}</span>}
      </p>
      {days.length === 0 ? (
        <p className="text-sm text-hint">Davomat hali belgilanmagan</p>
      ) : (
        <>
          <p className="text-sm">
            Oxirgi 30 kun: keldi {n("PRESENT")}, kechikdi {n("LATE")}, kelmadi {n("ABSENT")}
          </p>
          <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {days.map((a) => (
              <li
                key={a.date}
                className={`rounded-xl px-2 py-1.5 text-center text-xs font-bold ${CHIP[a.status]}`}
              >
                <span className="block tabular-nums">{formatDay(a.date)}</span>
                <span className="block font-semibold">{ATTENDANCE_LABELS[a.status]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
