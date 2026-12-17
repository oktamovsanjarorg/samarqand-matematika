import type { AttendanceStatus, HomeworkStatus, MyAttendance } from "@samarqand/shared";
import {
  Block,
  EmptyState,
  List,
  Panjara,
  PanjaraLegend,
  Row,
  Skeleton,
  Tag,
  type PanjaraCell,
} from "@samarqand/ui";
import type { ComponentProps } from "react";
import { useSchool } from "../../lib/me";
import { monthName, thisMonth, uzDay, weekdayName } from "../../lib/today";

const CELL = { PRESENT: "full", LATE: "half", ABSENT: "miss" } as const satisfies Record<string, PanjaraCell>;
const STATUS: Record<AttendanceStatus, string> = { PRESENT: "Keldi", LATE: "Kechikdi", ABSENT: "Kelmadi" };
type Tone = ComponentProps<typeof Tag>["tone"];
const HOMEWORK: Record<HomeworkStatus, { text: string; tone: Tone }> = {
  DONE: { text: "Vazifa qilingan", tone: "ok" },
  PARTIAL: { text: "Vazifa chala", tone: "warn" },
  NOT_DONE: { text: "Vazifa qilinmagan", tone: "bad" },
};

/** Shu oy: nechta darsga kelgani va panjara */
function Month({ rows }: { rows: MyAttendance[] }) {
  const came = rows.filter((r) => r.status !== "ABSENT").length;
  const missed = rows.length - came;
  return (
    <Block title={monthName(rows[0]?.date ?? "")} testId="attendance-month">
      <div className="mb-2.5 flex items-end justify-between gap-2">
        <p className="text-hint">
          <b className="text-big text-text">{came}</b> / {rows.length} dars
        </p>
        {missed > 0 && <Tag tone="bad">{missed} marta kelmagan</Tag>}
      </div>
      <Panjara
        cells={rows.map((r) => CELL[r.status])}
        label={`Shu oy ${rows.length} darsdan ${came} tasiga keldingiz`}
        side={34}
      />
      <div className="mt-2.5">
        <PanjaraLegend kind="attendance" />
      </div>
    </Block>
  );
}

function LessonRow({ r }: { r: MyAttendance }) {
  const hw = r.homework && HOMEWORK[r.homework];
  return (
    <Row
      title={`${uzDay(r.date)}, ${weekdayName(r.date)}`}
      sub={
        <>
          {STATUS[r.status]}
          {r.note && <span className="block break-words">Ustoz izohi: {r.note}</span>}
        </>
      }
      value={hw && <Tag tone={hw.tone}>{hw.text}</Tag>}
    />
  );
}

/** Natijalar → Davomat (R-04): shu oy panjarasi va oxirgi 30 kun darslari (T-065) */
export function AttendanceTab() {
  const school = useSchool();
  if (school.isLoading) return <Skeleton className="mx-4 h-40" />;
  const rows = school.data?.attendance ?? [];
  if (!rows.length)
    return (
      <EmptyState
        title="Hali davomat yoʻq"
        hint="Ustoz darsda belgilagach, shu yerda chiqadi."
        art={<Panjara cells={["none", "none", "none", "none", "none"]} label="Belgilanmagan darslar" />}
      />
    );
  const month = thisMonth(rows, new Date());
  return (
    <div className="flex flex-col gap-2.5" data-testid="attendance">
      {month.length > 0 && <Month rows={month} />}
      <Block flush title="Darslar">
        <p className="px-4 pb-1 text-sub text-hint">Oxirgi 30 kun</p>
        <List label="Darslar">
          {rows.map((r) => (
            <LessonRow key={r.date} r={r} />
          ))}
        </List>
      </Block>
    </div>
  );
}
