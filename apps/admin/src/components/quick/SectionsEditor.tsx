import { QUICK_TYPES, QUICK_TYPE_LABELS, type QuickSection, type QuickType } from "@samarqand/shared";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { mergeInto, splitLast, type QuickDraft } from "../../lib/quick";

const small = "min-h-10 rounded-lg border border-hint/25 bg-section px-2 text-sm";

function SectionControls(p: { s: QuickSection; label: string; onChange: (s: QuickSection) => void }) {
  const { s, label } = p;
  return (
    <div className="flex flex-wrap gap-2">
      <select
        value={s.type}
        onChange={(e) => p.onChange({ ...s, type: e.target.value as QuickType })}
        aria-label={`${label}: javob turi`}
        className={`${small} flex-1`}
      >
        {QUICK_TYPES.map((t) => (
          <option key={t} value={t}>
            {QUICK_TYPE_LABELS[t]}
          </option>
        ))}
      </select>
      {s.type === "choice" && (
        <select
          value={s.options}
          onChange={(e) => p.onChange({ ...s, options: Number(e.target.value) })}
          aria-label={`${label}: variantlar soni`}
          className={small}
        >
          {[2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n} variant
            </option>
          ))}
        </select>
      )}
      <label className="flex items-center gap-1 text-sm">
        <input
          inputMode="decimal"
          value={String(s.points).replace(".", ",")}
          onChange={(e) => p.onChange({ ...s, points: Number(e.target.value.replace(",", ".")) || 1 })}
          aria-label={`${label}: ball`}
          className={`${small} w-16 text-center`}
        />
        ball
      </label>
    </div>
  );
}

function SectionRow(p: {
  s: QuickSection;
  i: number;
  onChange: (s: QuickSection) => void;
  onRemove?: () => void;
}) {
  const { s } = p;
  const label = s.from === s.to ? `${s.from}-savol` : `${s.from}–${s.to}-savollar`;
  return (
    <li className="space-y-2 rounded-lg bg-surface p-2" data-testid="quick-section">
      <div className="flex items-center gap-2">
        <span className="text-sm font-bold">{label}</span>
        <span className="text-xs text-hint">({s.to - s.from + 1} ta)</span>
        <span className="flex-1" />
        {p.onRemove && (
          <button
            type="button"
            onClick={p.onRemove}
            aria-label={`${label}: boʻlimni olib tashlash`}
            className="tap p-2 text-hint"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <SectionControls s={s} label={label} onChange={p.onChange} />
    </li>
  );
}

/** Oxirgi N ta savolni boshqa turga ajratish (matematikada: 1–30 test, 31–35 son javob) */
function SplitForm({ d, set }: { d: QuickDraft; set: (p: Partial<QuickDraft>) => void }) {
  const [n, setN] = useState("5");
  const [type, setType] = useState<QuickType>("numeric");
  const add = () => set({ sections: splitLast(d.sections, Number(n) || 1, type) });
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>Oxirgi</span>
      <input
        value={n}
        onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        aria-label="Nechta savol"
        className={`${small} w-14 text-center`}
      />
      <span>ta savol:</span>
      <select
        value={type}
        onChange={(e) => setType(e.target.value as QuickType)}
        aria-label="Yangi boʻlim turi"
        className={small}
      >
        {QUICK_TYPES.map((t) => (
          <option key={t} value={t}>
            {QUICK_TYPE_LABELS[t]}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={add}
        className="tap flex min-h-10 items-center gap-1 rounded-lg px-2 font-semibold text-link"
      >
        <Plus size={16} /> Ajratish
      </button>
    </div>
  );
}

/** Bo'limlar: savollar oralig'i, javob turi, variantlar soni va ball */
export function SectionsEditor({ d, set }: { d: QuickDraft; set: (p: Partial<QuickDraft>) => void }) {
  const update = (i: number, s: QuickSection) =>
    set({ sections: d.sections.map((x, j) => (j === i ? s : x)) });
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-hint">Javob turlari va ball</p>
      <ul className="space-y-2">
        {d.sections.map((s, i) => (
          <SectionRow
            key={s.from}
            s={s}
            i={i}
            onChange={(x) => update(i, x)}
            onRemove={i > 0 ? () => set({ sections: mergeInto(d.sections, i) }) : undefined}
          />
        ))}
      </ul>
      <SplitForm d={d} set={set} />
    </div>
  );
}
