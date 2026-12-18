import type { AttendanceStatus, MyAttendance } from "@samarqand/shared";
import { Panjara, type PanjaraCell } from "@samarqand/ui";

const CELL: Record<AttendanceStatus, PanjaraCell> = { PRESENT: "full", LATE: "half", ABSENT: "miss" };

/** "8 darsdan 7 tasiga keldi, vazifani 6 marta toʻliq qildi" (kechikkan ham kelgan) */
export function attendanceText(rows: MyAttendance[]): string {
  const came = rows.filter((a) => a.status !== "ABSENT").length;
  const done = rows.filter((a) => a.homework === "DONE").length;
  const checked = rows.some((a) => a.homework);
  const base = `${rows.length} darsdan ${came} tasiga keldi`;
  return checked ? `${base}, vazifani ${done} marta toʻliq qildi` : base;
}

/** Oxirgi 30 kun darslari, eskisi chapda (serverdan yangisi birinchi keladi) */
export function AttendancePanjara({ rows, side }: { rows: MyAttendance[]; side?: number }) {
  return (
    <div className="flex flex-wrap">
      <Panjara
        cells={[...rows].reverse().map((a) => CELL[a.status])}
        label={attendanceText(rows)}
        side={side ?? 22}
      />
    </div>
  );
}
