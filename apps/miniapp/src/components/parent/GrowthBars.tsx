export interface Bar {
  key: string;
  label: string;
  /** To'liq nom: ekran o'quvchi dasturi uchun */
  title: string;
  value: number | null;
}

/**
 * Davrlar bo'yicha foiz ustunlari (T-350), shkala doim 0–100. Ustun bosilsa shu davr tanlanadi;
 * ma'lumotsiz davr past kulrang chiziq bo'lib ko'rinadi.
 */
export function GrowthBars(p: {
  title: string;
  bars: Bar[];
  /** 100% ustun balandligi, px */
  height: number;
  selected: number;
  onSelect: (i: number) => void;
}) {
  return (
    <div className="space-y-1" role="group" aria-label={p.title}>
      <p className="text-xs font-bold text-hint">{p.title}</p>
      <div className="flex gap-1">
        {p.bars.map((b, i) => {
          const on = i === p.selected;
          return (
            <button
              key={b.key}
              type="button"
              aria-pressed={on}
              aria-label={`${b.title}: ${b.value === null ? "maʼlumot yoʻq" : `${b.value}%`}`}
              onClick={() => p.onSelect(i)}
              className={`min-w-0 flex-1 rounded-lg px-0.5 py-1 ${on ? "bg-brand-soft" : ""}`}
            >
              <span
                className="flex flex-col items-center justify-end gap-0.5"
                // Tepasida foiz yozuviga 20px joy
                style={{ height: p.height + 20 }}
              >
                <span
                  className={`text-[11px] tabular-nums ${on ? "font-extrabold text-text" : "font-semibold text-hint"}`}
                >
                  {b.value === null ? "" : `${b.value}%`}
                </span>
                <span
                  className={`w-full max-w-6 rounded-t ${b.value === null ? "bg-hint/20" : on ? "bg-brand" : "bg-hint/40"}`}
                  style={{ height: b.value === null ? 2 : Math.max(3, (b.value * p.height) / 100) }}
                />
              </span>
              <span
                className={`mt-1 block text-center text-[11px] tabular-nums ${on ? "font-bold text-text" : "text-hint"}`}
              >
                {b.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
