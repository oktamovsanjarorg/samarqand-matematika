import { Block, cx } from "@samarqand/ui";

/** Savollar raqamlari: joriy, javob berilgan va javobsiz. Bosilsa o'sha savolga o'tadi */
export function QuestionGrid(p: { answered: boolean[]; current: number; onJump: (i: number) => void }) {
  return (
    <Block>
      <nav className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5" aria-label="Savollar">
        {p.answered.map((done, i) => (
          <button
            key={i}
            type="button"
            onClick={() => p.onJump(i)}
            aria-current={i === p.current ? "step" : undefined}
            aria-label={`${i + 1}-savol${done ? ", javob berilgan" : ""}`}
            className={cx(
              "tap min-h-tap rounded-ctl font-semibold tabular-nums",
              i === p.current ? "bg-brand text-white" : done ? "bg-brand/15 text-brand" : "bg-soft text-hint",
            )}
          >
            {i + 1}
          </button>
        ))}
      </nav>
    </Block>
  );
}
