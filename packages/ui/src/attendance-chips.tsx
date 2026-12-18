import { cx } from "./cx";

/** Davomat holati: keldi / kechikdi / kelmadi */
export type ChipStatus = "PRESENT" | "LATE" | "ABSENT";

const LOOK = {
  PRESENT: { mark: "✔️", word: "keldi", tone: "bg-success/10 text-success" },
  LATE: { mark: "🕒", word: "kechikdi", tone: "bg-accent/10 text-accent" },
  ABSENT: { mark: "❌", word: "kelmadi", tone: "bg-danger/10 text-danger" },
} as const;

/** "2026-12-12" → "12.12" */
export function chipDate(date: string): string {
  const [, m, d] = date.split("-");
  return m && d ? `${d.slice(0, 2)}.${m}` : date;
}

/**
 * Davomat belgilari: har dars uchun sana + belgi (✔️ keldi, 🕒 kechikdi, ❌ kelmadi); so'z tooltip va ekran o'quvchi uchun. Faqat rangga tayanmaydi.
 * `rows` tartibi saqlanadi: eskisi chapda, eng yangisi o'ngda (chaqiruvchi tartiblaydi).
 */
export function AttendanceChips(props: {
  rows: { date: string; status: ChipStatus }[];
  label: string;
  onBrand?: boolean;
}) {
  return (
    <ul aria-label={props.label} className="flex flex-wrap gap-1.5" data-testid="attendance-chips">
      {props.rows.map((r) => {
        const l = LOOK[r.status];
        return (
          <li
            key={r.date}
            data-status={r.status}
            title={`${chipDate(r.date)}: ${l.word}`}
            className={cx(
              "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-cap font-semibold",
              props.onBrand ? "bg-white/15 text-white" : l.tone,
            )}
          >
            <span aria-hidden="true">{l.mark}</span>
            <span className="tabular-nums">{chipDate(r.date)}</span>
            <span className="sr-only">{l.word}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Belgilar izohi (legenda) */
export function AttendanceChipsLegend() {
  return (
    <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-cap font-normal text-hint">
      {(["PRESENT", "LATE", "ABSENT"] as const).map((s) => (
        <li key={s} className="inline-flex items-center gap-1">
          <span aria-hidden="true">{LOOK[s].mark}</span>
          {LOOK[s].word}
        </li>
      ))}
    </ul>
  );
}
