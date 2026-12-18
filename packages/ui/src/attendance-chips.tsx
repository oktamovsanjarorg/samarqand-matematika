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

type ChipRow = { date: string; status: ChipStatus };
/** Bosib o'zgartirish (xodim): `onPress` holatni almashtiradi, `changed` saqlanmagan o'zgarishni belgilaydi */
export interface ChipsEdit {
  onPress: (row: ChipRow) => void;
  changed: (date: string) => boolean;
}

const CHIP = "inline-flex items-center gap-1 whitespace-nowrap rounded-md font-semibold";

function ChipBody({ r }: { r: ChipRow }) {
  return (
    <>
      <span aria-hidden="true">{LOOK[r.status].mark}</span>
      <span className="tabular-nums">{chipDate(r.date)}</span>
      <span className="sr-only">{LOOK[r.status].word}</span>
    </>
  );
}

/** Bosiladigan chip: barmoq uchun kattaroq, o'zgargani halqa va nuqta bilan ajralib turadi */
function ChipButton({ r, edit }: { r: ChipRow; edit: ChipsEdit }) {
  const changed = edit.changed(r.date);
  return (
    <button
      type="button"
      data-changed={changed ? "true" : undefined}
      title={`${chipDate(r.date)}: ${LOOK[r.status].word}. Bosing: almashadi`}
      onClick={() => edit.onPress(r)}
      className={cx(
        CHIP,
        "relative min-h-10 select-none px-3 text-sub focus-visible:outline focus-visible:outline-2 focus-visible:outline-link",
        LOOK[r.status].tone,
        changed && "ring-2 ring-inset ring-link",
      )}
    >
      <ChipBody r={r} />
      {changed && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-link" />
      )}
    </button>
  );
}

/**
 * Davomat belgilari: har dars uchun sana + belgi (✔️ keldi, 🕒 kechikdi, ❌ kelmadi); so'z tooltip va ekran o'quvchi uchun. Faqat rangga tayanmaydi.
 * `rows` tartibi saqlanadi: eskisi chapda, eng yangisi o'ngda (chaqiruvchi tartiblaydi).
 * `edit` berilsa har chip tugma bo'ladi (admin kartasi).
 */
export function AttendanceChips(props: {
  rows: ChipRow[];
  label: string;
  onBrand?: boolean;
  edit?: ChipsEdit;
}) {
  const { edit } = props;
  return (
    <ul aria-label={props.label} className="flex flex-wrap gap-1.5" data-testid="attendance-chips">
      {props.rows.map((r) =>
        edit ? (
          <li key={r.date} data-status={r.status}>
            <ChipButton r={r} edit={edit} />
          </li>
        ) : (
          <li
            key={r.date}
            data-status={r.status}
            title={`${chipDate(r.date)}: ${LOOK[r.status].word}`}
            className={cx(
              CHIP,
              "px-2 py-0.5 text-cap",
              props.onBrand ? "bg-white/15 text-white" : LOOK[r.status].tone,
            )}
          >
            <ChipBody r={r} />
          </li>
        ),
      )}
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
