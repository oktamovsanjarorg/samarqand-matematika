import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { tashkentToday } from "../../lib/groups";
import { dayLabel, human, shiftDay } from "../../lib/day-label";

/** URL'dagi `sana` (oylik jadvaldan kelganda): to'g'ri va kelajak emas bo'lsa, aks holda bugun */
export function initialDay(param: string | null, today = tashkentToday()): string {
  return param && /^\d{4}-\d{2}-\d{2}$/.test(param) && param <= today ? param : today;
}

const ARROW = "tap grid h-11 w-11 shrink-0 place-items-center rounded-ctl text-brand disabled:opacity-30";

/**
 * R-07 (panel-04): "‹ Bugun, 17-dekabr ›". Strelkalar bir kun oldinga-orqaga, sana bosilsa kalendar ochiladi
 * (ko'rinmas `input type=date` ustida turadi). 50-band: o'tgan kunni tuzatish ko'rinib turadi, "Bugunga qaytish"
 */
export function DayPicker(p: { date: string; onChange: (d: string) => void; side?: ReactNode }) {
  const today = tashkentToday();
  const { date, onChange } = p;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Oldingi kun"
          className={ARROW}
          onClick={() => onChange(shiftDay(date, -1))}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <label className="tap relative min-w-0 rounded-ctl px-1 py-2 font-bold">
          <span aria-hidden="true">{dayLabel(date, today)}</span>
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            aria-label="Sana"
            className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0"
          />
        </label>
        <button
          type="button"
          aria-label="Keyingi kun"
          className={ARROW}
          disabled={date >= today}
          onClick={() => onChange(shiftDay(date, 1))}
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
        <span className="ml-auto shrink-0">{p.side}</span>
      </div>
      {date < today && (
        <p
          role="status"
          className="flex flex-wrap items-center gap-x-3 rounded-ctl bg-accent/10 px-3 py-2 text-sub"
        >
          <span className="flex-1">
            <b>{human(date)}</b> davomati tuzatilmoqda: belgini oʻzgartirib saqlang.
          </span>
          <button
            type="button"
            className="tap min-h-10 font-semibold text-link"
            onClick={() => onChange(today)}
          >
            Bugunga qaytish
          </button>
        </p>
      )}
    </div>
  );
}
