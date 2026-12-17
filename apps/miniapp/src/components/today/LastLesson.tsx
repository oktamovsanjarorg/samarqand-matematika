import type { AttendanceStatus, HomeworkStatus, MyAttendance } from "@samarqand/shared";
import { Block, cx, Note } from "@samarqand/ui";
import { Check, CircleDashed, Clock, X, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { uzDay } from "../../lib/today";

type Line = { Icon: LucideIcon; text: string; tone?: string };

const CAME: Record<AttendanceStatus, Line> = {
  PRESENT: { Icon: Check, text: "Darsga keldingiz" },
  LATE: { Icon: Clock, text: "Darsga kechikib keldingiz", tone: "text-accent" },
  ABSENT: { Icon: X, text: "Darsga kelmadingiz", tone: "text-danger" },
};

const HOMEWORK: Record<HomeworkStatus, Line> = {
  DONE: { Icon: Check, text: "Uy vazifasi bajarilgan" },
  PARTIAL: { Icon: CircleDashed, text: "Uy vazifasi chala", tone: "text-accent" },
  NOT_DONE: { Icon: X, text: "Uy vazifasi bajarilmagan", tone: "text-danger" },
};

function Status({ line: { Icon, text, tone } }: { line: Line }) {
  return (
    <p className={cx("flex items-center gap-2", tone)}>
      <Icon size={19} className="shrink-0" aria-hidden /> {text}
    </p>
  );
}

export const SECTION_LINK = "tap text-sub font-semibold text-link";

/** Oxirgi dars: davomat, uy vazifasi va ustoz izohi (botdagi xabar bilan bir xil, BR-G03) */
export function LastLesson({ row }: { row: MyAttendance }) {
  return (
    <Block
      title={`Oxirgi dars, ${uzDay(row.date)}`}
      testId="last-lesson"
      action={
        <Link to="/results?tab=davomat" className={SECTION_LINK}>
          Davomatim
        </Link>
      }
    >
      <div className="space-y-1">
        <Status line={CAME[row.status]} />
        {row.homework && <Status line={HOMEWORK[row.homework]} />}
      </div>
      {row.note && (
        <div className="mt-2.5 break-words">
          <Note>
            <b>Ustoz izohi:</b> {row.note}
          </Note>
        </div>
      )}
    </Block>
  );
}
