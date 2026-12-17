import { cx } from "@samarqand/ui";
import { useId } from "react";
import { buildSchedule, DAY_SHORT, WEEK } from "../../lib/group-schedule";
import { ScheduleHint } from "./ScheduleHint";

export interface ScheduleValue {
  days: number[];
  time: string;
}

const LAB = "mb-1 block text-sub font-semibold";
const INPUT =
  "min-h-btn w-full rounded-ctl border border-field bg-section px-3 py-2.5 text-base outline-none focus:border-2 focus:border-link";

/**
 * R-07 (panel-03, panel-06): dars kunlari bosib tanlanadi, vaqt alohida. Jadval matni shu tanlovdan yasaladi,
 * shuning uchun eslatma (T-270) noto'g'ri yozilgan matn tufayli ishlamay qolmaydi. Tizim tushungani ostida
 */
export function ScheduleFields(p: { value: ScheduleValue; onChange: (v: ScheduleValue) => void }) {
  const { days, time } = p.value;
  const id = useId();
  const toggle = (d: number) =>
    p.onChange({ time, days: days.includes(d) ? days.filter((x) => x !== d) : [...days, d] });
  return (
    <>
      <div>
        <p className={LAB} id={id}>
          Dars kunlari
        </p>
        <div role="group" aria-labelledby={id} className="flex gap-1.5">
          {WEEK.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days.includes(d)}
              onClick={() => toggle(d)}
              className={cx(
                "tap min-h-10 flex-1 rounded-full text-sub font-semibold",
                days.includes(d) ? "bg-brand text-white" : "bg-soft",
              )}
            >
              {DAY_SHORT[d]}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className={LAB}>Vaqti</span>
        <input
          type="time"
          value={time}
          onChange={(e) => p.onChange({ days, time: e.target.value })}
          className={INPUT}
        />
      </label>
      <ScheduleHint schedule={buildSchedule(days, time) ?? ""} />
    </>
  );
}

export { INPUT as FIELD_INPUT, LAB as FIELD_LABEL };
