import { tashkentToday } from "../../lib/groups";

const shift = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const human = (date: string) => date.split("-").reverse().join(".");

/** URL'dagi `sana` (oylik jadvaldan kelganda): to'g'ri va kelajak emas bo'lsa, aks holda bugun */
export function initialDay(param: string | null, today = tashkentToday()): string {
  return param && /^\d{4}-\d{2}-\d{2}$/.test(param) && param <= today ? param : today;
}

function Chip(p: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={p.on}
      onClick={p.onClick}
      className={`tap min-h-11 rounded-xl px-3 text-sm font-semibold ${p.on ? "bg-brand text-white" : "bg-hint/10 text-text"}`}
    >
      {p.label}
    </button>
  );
}

/**
 * 50-band: o'tgan kunni tuzatish ko'rinib tursin: «Bugun», «Kecha» va istalgan kun. Eski kun tanlansa izoh:
 * belgini o'zgartirib saqlash mumkin (xabar haqidagi izohni Sheet beradi, T-242)
 */
export function DayPicker({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const today = tashkentToday();
  const yesterday = shift(today, -1);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Chip on={date === today} label="Bugun" onClick={() => onChange(today)} />
        <Chip on={date === yesterday} label="Kecha" onClick={() => onChange(yesterday)} />
        <label className="flex items-center gap-2 text-sm text-hint">
          Boshqa kun
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            aria-label="Sana"
            className="min-h-11 rounded-xl border border-hint/25 bg-section px-3 text-sm text-text"
          />
        </label>
      </div>
      {date < today && (
        <p role="status" className="rounded-xl bg-accent/10 px-3 py-2 text-sm">
          <b>{human(date)}</b> davomati tuzatilmoqda: belgini oʻzgartirib «Saqlash»ni bosing.
        </p>
      )}
    </div>
  );
}
