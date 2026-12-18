import type { MyAttendance } from "@samarqand/shared";
import { AttendanceChips, AttendanceChipsLegend, type ChipsEdit } from "@samarqand/ui";

/** "8 darsdan 7 tasiga keldi, vazifani 6 marta toʻliq qildi" (kechikkan ham kelgan) */
export function attendanceText(rows: MyAttendance[]): string {
  const came = rows.filter((a) => a.status !== "ABSENT").length;
  const done = rows.filter((a) => a.homework === "DONE").length;
  const checked = rows.some((a) => a.homework);
  const base = `${rows.length} darsdan ${came} tasiga keldi`;
  return checked ? `${base}, vazifani ${done} marta toʻliq qildi` : base;
}

/**
 * Oxirgi 30 kun darslari: sana + belgi + so'z, eng yangisi o'ngda (serverdan yangisi birinchi keladi).
 * `edit` berilsa chiplar bosiladi (davomatni o'zgartira oladigan xodim)
 */
export function AttendancePanjara({ rows, edit }: { rows: MyAttendance[]; side?: number; edit?: ChipsEdit }) {
  return (
    <div className="space-y-1.5">
      <AttendanceChips rows={[...rows].reverse()} label={attendanceText(rows)} edit={edit} />
      <AttendanceChipsLegend />
    </div>
  );
}
