/** Tayyor savollar: bosilsa darhol yuboriladi */
export function PromptChips(p: { items: string[]; label: string; onPick: (text: string) => void }) {
  return (
    <div className="flex scroll-mb-32 flex-wrap gap-2" role="group" aria-label={p.label}>
      {p.items.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => p.onPick(t)}
          className="tap min-h-11 rounded-xl border border-brand/30 bg-section px-3 py-2 text-left text-sm font-semibold text-brand"
        >
          {t}
        </button>
      ))}
    </div>
  );
}
