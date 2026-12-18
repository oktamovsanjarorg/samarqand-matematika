import { CAME_STATUSES, type AttendanceSheet } from "@samarqand/shared";
import { Hero } from "@samarqand/ui";
import { StudentLink } from "../BackNav";

type SheetRow = AttendanceSheet["rows"][number];

/** E'tibor kerak: kelmagan yoki vazifa qilmagan (kechikkan ham shu yerda) */
function reason(r: SheetRow): string | null {
  if (r.status === "ABSENT") return r.note ? `Kelmadi: ${r.note}` : "Kelmadi";
  if (r.homework === "NOT_DONE") return "Vazifa qilmagan";
  if (r.status === "LATE") return "Kechikdi";
  return null;
}

/**
 * R-07 (panel-04, "Saqlangandan keyin"): natija bitta gapda va kimga e'tibor kerak. Ro'yxat ostida qoladi,
 * belgini tuzatish mumkin; o'zgarish bo'lsa bu blok yo'qoladi
 */
export function AttendanceDone({ sheet, notifies }: { sheet: AttendanceSheet; notifies: boolean }) {
  const rows = sheet.rows.filter((r) => !r.left && !r.later);
  const came = rows.filter((r) => r.status && CAME_STATUSES.includes(r.status)).length;
  const attention = sheet.rows.flatMap((r) => {
    const why = reason(r);
    return why ? [{ r, why }] : [];
  });
  return (
    <div data-testid="attendance-done">
      <Hero
        label={notifies ? "Saqlandi. Oʻquvchilarga va ota-onalariga xabar boradi" : "Saqlandi"}
        value={`${rows.length} tadan ${came} tasi keldi`}
      />
      {attention.length > 0 && (
        <div className="px-4 pt-3">
          <h3 className="text-block">Eʼtibor bering</h3>
          <ul>
            {attention.map(({ r, why }) => (
              <li
                key={r.userId}
                className="flex min-h-11 items-center justify-between gap-3 border-b border-line py-1.5"
              >
                <StudentLink id={r.userId} className="min-w-0 truncate font-[550] text-link">
                  {r.name}
                </StudentLink>
                <span
                  className={
                    r.status === "ABSENT" ? "shrink-0 text-sub text-danger" : "shrink-0 text-sub text-hint"
                  }
                >
                  {why}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
