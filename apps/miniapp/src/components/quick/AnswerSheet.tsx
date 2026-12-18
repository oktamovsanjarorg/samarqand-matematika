import type { QuickSection } from "@samarqand/shared";
import { LETTERS, questionsOf } from "../../lib/quick";

type Props = {
  sections: QuickSection[];
  answers: Record<string, string>;
  set: (q: number, value: string, delay?: number) => void;
};

export function ChoiceButtons(p: { q: number; s: QuickSection; value: string; set: Props["set"] }) {
  return (
    <div className="flex gap-1.5" role="radiogroup" aria-label={`${p.q}-savol`}>
      {LETTERS.slice(0, p.s.options).map((l) => {
        const on = p.value === l;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${p.q}-savol: ${l.toUpperCase()}`}
            onClick={() => p.set(p.q, on ? "" : l)}
            className={`tap flex h-11 w-11 min-w-0 shrink items-center justify-center rounded-full border font-bold ${on ? "border-brand bg-brand text-white" : "border-field bg-section text-track-text"}`}
          >
            {l.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

const PLACEHOLDER = { numeric: "Son: 12 yoki 3/4", expression: "Ifoda: 2(x+1)", text: "Javob" } as const;

/** Javoblar varaqasi: hamma savol bir ro'yxatda; variant — doiracha, ochiq savol — maydon */
export function AnswerSheet({ sections, answers, set }: Props) {
  return (
    <ol className="divide-y divide-line bg-section md:rounded-block" aria-label="Javoblar varaqasi">
      {questionsOf(sections).map(({ q, s }) => {
        const value = answers[String(q)] ?? "";
        return (
          <li
            key={q}
            id={`q-${q}`}
            className="flex min-h-[52px] items-center gap-3 px-4 py-1"
            data-testid="sheet-row"
          >
            <span className={`w-7 shrink-0 font-bold tabular-nums ${value ? "text-brand" : "text-hint"}`}>
              {q}
            </span>
            {s.type === "choice" ? (
              <ChoiceButtons q={q} s={s} value={value} set={set} />
            ) : (
              <input
                value={value}
                onChange={(e) => set(q, e.target.value, 600)}
                inputMode={s.type === "numeric" ? "decimal" : "text"}
                placeholder={PLACEHOLDER[s.type]}
                aria-label={`${q}-savol javobi`}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-hint/25 bg-bg px-3 text-base"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
