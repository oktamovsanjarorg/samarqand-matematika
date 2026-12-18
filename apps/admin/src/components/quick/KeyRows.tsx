import type { QuickExpected, QuickSection } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { X } from "lucide-react";

export type Slots = {
  s: QuickSection;
  keyOf: (q: number) => QuickExpected | null;
  setMany: (from: number, list: (QuickExpected | null)[]) => void;
};

const LETTERS = "abcdef";

function Circle(p: { on: boolean; label: string; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={p.on}
      aria-label={p.label}
      onClick={p.onClick}
      className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${p.on ? "bg-brand text-white" : "bg-section text-hint shadow-[inset_0_0_0_1.5px] shadow-field"}`}
    >
      {p.children}
    </button>
  );
}

/** Bitta savol: harflar va "bekor" (hammaga ball). Tanlangan harf qayta bosilsa javob olinadi */
function ChoiceRow(p: {
  q: number;
  options: number;
  k: QuickExpected | null;
  set: (k: QuickExpected | null) => void;
}) {
  const { q, k } = p;
  const voided = k?.t === "void";
  const chosen = k?.t === "choice" ? k.v : [];
  return (
    <li className="flex min-h-row items-center gap-1.5 border-t border-line px-3 first:border-t-0">
      <b className={`w-6 shrink-0 ${k ? "" : "text-danger"}`}>{q}</b>
      {[...LETTERS.slice(0, p.options)].map((l) => {
        const on = chosen.includes(l);
        return (
          <Circle
            key={l}
            on={on}
            label={`${q}-savol: ${l.toUpperCase()}`}
            onClick={() => p.set(on && chosen.length === 1 ? null : { t: "choice", v: [l] })}
          >
            {l.toUpperCase()}
          </Circle>
        );
      })}
      <span className="flex-1" />
      <button
        type="button"
        aria-pressed={voided}
        aria-label={`${q}-savol: bekor qilish`}
        onClick={() => p.set(voided ? null : { t: "void" })}
        className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-full ${voided ? "bg-danger text-white" : "text-hint"}`}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

export function ChoiceRows({ s, keyOf, setMany }: Slots) {
  return (
    <Block flush>
      <ol aria-label="Kalit jadvali">
        {Array.from({ length: s.to - s.from + 1 }, (_, i) => {
          const q = s.from + i;
          return <ChoiceRow key={q} q={q} options={s.options} k={keyOf(q)} set={(k) => setMany(q, [k])} />;
        })}
      </ol>
    </Block>
  );
}
