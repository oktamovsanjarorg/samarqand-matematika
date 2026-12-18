import { ATTENDANCE_LABELS, type ChildDayMark, type ChildProgress } from "@samarqand/shared";
import { Block, Chips, EmptyState, List, Row, Tag } from "@samarqand/ui";
import { useState } from "react";
import { uzDateWeekday } from "../../lib/time";
import { todayKey } from "./growth";
import { LESSON_FILTERS, recentLessons, type LessonFilter } from "./lessons";

const HOMEWORK = {
  DONE: { text: "Vazifa qilingan", tone: "ok" },
  PARTIAL: { text: "Vazifa chala", tone: "warn" },
  NOT_DONE: { text: "Vazifa qilinmagan", tone: "bad" },
} as const;

function Day({ d }: { d: ChildDayMark }) {
  const absent = d.status === "ABSENT";
  const homework = !absent && d.homework ? HOMEWORK[d.homework] : null;
  return (
    <Row
      testId="child-day"
      title={uzDateWeekday(d.date)}
      sub={
        // Kelmagan kunda holat belgida turadi: ikkinchi marta yozilmaydi
        (!absent || d.note) && (
          <>
            {!absent && <span className="block">{ATTENDANCE_LABELS[d.status]}</span>}
            {d.note && <span className="block">Ustoz izohi: {d.note}</span>}
          </>
        )
      }
      value={
        absent ? <Tag tone="bad">Kelmadi</Tag> : homework && <Tag tone={homework.tone}>{homework.text}</Tag>
      }
    />
  );
}

/** "Davomat" (T-303, T-352): oxirgi 30 kun darslari; faqat kuni bor filtrlar chiqadi */
export function AttendanceTab({ d }: { d: ChildProgress }) {
  const [filter, setFilter] = useState<LessonFilter>("all");
  const days = recentLessons(d.days, todayKey());
  const options = LESSON_FILTERS.map((f) => ({
    value: f.id,
    label: f.label,
    count: f.id === "all" ? undefined : days.filter(f.match).length,
  })).filter((o) => o.count !== 0);
  // Yangilangan ma'lumotda tanlangan turdagi kun qolmasa, hammasi ko'rinadi
  const current = options.some((o) => o.value === filter) ? filter : "all";
  const match = LESSON_FILTERS.find((f) => f.id === current)?.match ?? (() => true);
  if (!days.length)
    return <EmptyState title="Davomat belgilanmagan" hint="Oxirgi 30 kunda ustoz davomat belgilamagan." />;
  return (
    <div className="flex flex-col gap-2.5" data-testid="child-attendance">
      {options.length > 1 && (
        <Chips options={options} value={current} onChange={setFilter} label="Qaysi kunlar" />
      )}
      <Block flush>
        <List>
          {days.filter(match).map((day, i) => (
            <Day key={`${day.date}-${i}`} d={day} />
          ))}
        </List>
      </Block>
    </div>
  );
}
