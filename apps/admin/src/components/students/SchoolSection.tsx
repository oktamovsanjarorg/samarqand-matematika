import {
  ATTENDANCE_LABELS,
  ATTENDANCE_STATUSES,
  type AdminStudentCard,
  type AttendanceStatus,
} from "@samarqand/shared";
import { usePermissions } from "../../lib/permissions";
import { GroupLink } from "../BackNav";
import { LeaveDialog, MonthSaveBar } from "../groups/MonthSaveBar";
import { useLeaveChoice } from "../groups/use-leave-guard";
import { AttendancePanjara } from "../student/AttendancePanjara";
import { Section } from "./CardSections";
import { useCardAttendance } from "./use-card-attendance";

/**
 * Guruh, davomat va ota-ona (T-065 ma'lumoti). Davomatni belgilay oladigan xodim (GROUPS) chipni bosib
 * holatni almashtiradi (keldi → kelmadi → kechikdi), o'zgarishlar pastdagi «Saqlash» bilan yoziladi
 * (oylik jadval bilan bir xil); saqlanmagan holda chiqishda tasdiq so'raladi
 */
export function SchoolSection({ c }: { c: AdminStudentCard }) {
  const { group, attendance, parents } = c.school;
  const canEdit = usePermissions().includes("GROUPS") && attendance.every((a) => a.groupId);
  const draft = useCardAttendance(c.student.id, attendance);
  const choice = useLeaveChoice(draft);
  const count = (s: AttendanceStatus) => draft.shown.filter((a) => a.status === s).length;
  return (
    <>
      <Section title="Guruh va davomat" testId="card-school">
        <p className="text-sm">
          {group && c.student.groupId ? (
            <>
              <GroupLink id={c.student.groupId}>{group.name}</GroupLink>
              {group.schedule ? ` · ${group.schedule}` : ""}
            </>
          ) : (
            "Guruhsiz"
          )}
        </p>
        {attendance.length > 0 && (
          <>
            <p className="text-sm">
              30 kun:{" "}
              {ATTENDANCE_STATUSES.map((s) => `${ATTENDANCE_LABELS[s].toLowerCase()} ${count(s)}`).join(", ")}
            </p>
            <AttendancePanjara
              rows={draft.shown}
              edit={canEdit ? { onPress: draft.press, changed: draft.changed } : undefined}
            />
            {canEdit && (
              <p className="text-cap text-hint">
                Sanani bosing: holat almashadi (keldi → kelmadi → kechikdi). Oʻzgarish «Saqlash» bosilganda
                yoziladi.
              </p>
            )}
          </>
        )}
        <p className="text-sm text-hint">
          Ota-ona: {parents.approved} tasdiqlangan{parents.pending ? `, ${parents.pending} kutilmoqda` : ""}
        </p>
      </Section>
      <div className="px-4 md:px-0">
        <MonthSaveBar d={draft} />
      </div>
      <LeaveDialog d={draft} choice={choice} />
    </>
  );
}
