import type { QuickBankQuestion, QuickSection } from "@samarqand/shared";
import { LETTERS, questionsOf } from "../../lib/quick";
import { MathText } from "../MathText";

type Props = {
  bank: QuickBankQuestion[];
  sections: QuickSection[];
  answers: Record<string, string>;
  set: (q: number, value: string, delay?: number) => void;
};

function Options(p: { q: number; options: string[]; value: string; set: Props["set"] }) {
  return (
    <div className="space-y-1.5" role="radiogroup" aria-label={`${p.q}-savol`}>
      {p.options.map((o, i) => {
        const l = LETTERS[i] ?? "";
        const on = p.value === l;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${p.q}-savol: ${l.toUpperCase()}`}
            onClick={() => p.set(p.q, on ? "" : l)}
            className={`tap flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${on ? "border-brand bg-brand/10" : "border-hint/25 bg-bg"}`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? "bg-brand text-white" : "bg-hint/10"}`}
            >
              {l.toUpperCase()}
            </span>
            <MathText text={o} className="min-w-0 flex-1 break-words" />
          </button>
        );
      })}
    </div>
  );
}

const PLACEHOLDER = { numeric: "Son: 12 yoki 3/4", expression: "Ifoda: 2(x+1)", text: "Javob" } as const;

/** T-343: savollar bankidan yig'ilgan test — savol matni formulalar bilan, javob shu yerning o'zida */
export function BankSheet({ bank, sections, answers, set }: Props) {
  return (
    <ol className="flex flex-col gap-2.5" aria-label="Savollar" data-testid="bank-sheet">
      {questionsOf(sections).map(({ q, s }) => {
        const b = bank[q - 1];
        const value = answers[String(q)] ?? "";
        return (
          <li
            key={q}
            id={`q-${q}`}
            className="space-y-3 bg-section px-4 py-3.5 md:rounded-block"
            data-testid="bank-question"
          >
            <div className="flex gap-2">
              <span className={`font-bold ${value ? "text-brand" : "text-hint"}`}>{q}.</span>
              <MathText text={b?.text ?? ""} className="min-w-0 flex-1 break-words" />
            </div>
            {s.type === "choice" ? (
              <Options q={q} options={b?.options ?? []} value={value} set={set} />
            ) : (
              <input
                value={value}
                onChange={(e) => set(q, e.target.value, 600)}
                inputMode={s.type === "numeric" ? "decimal" : "text"}
                placeholder={PLACEHOLDER[s.type]}
                aria-label={`${q}-savol javobi`}
                className="min-h-11 w-full rounded-lg border border-hint/25 bg-bg px-3 text-base"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
