import type { QuickExpected, QuickResultView } from "@samarqand/shared";
import { Link } from "react-router-dom";

const fmt = (n: number) => String(n).replace(".", ",");
const shown = (k: QuickExpected) =>
  k.t === "void"
    ? "bekor qilingan"
    : k.t === "choice"
      ? k.v.join(" / ").toUpperCase()
      : k.t === "text"
        ? k.v[0]
        : k.v;
const MARK = { correct: "✅", wrong: "❌", blank: "⬜", void: "➖" } as const;

function Review({ r: rows }: { r: NonNullable<QuickResultView["review"]> }) {
  return (
    <section className="space-y-2">
      <h2 className="font-bold">Javoblar</h2>
      <ol className="space-y-1" aria-label="Javoblar">
        {[...rows]
          .sort((a, b) => Number(a.state === "correct") - Number(b.state === "correct"))
          .map((x) => (
            <li
              key={x.q}
              className="flex items-center gap-2 rounded-xl bg-section px-3 py-2 text-sm"
              data-testid="review-row"
            >
              <span>{MARK[x.state]}</span>
              <b className="w-8">{x.q}</b>
              <span className="flex-1">Sizniki: {x.yours ? x.yours.toUpperCase() : "—"}</span>
              <span>Toʻgʻrisi: {shown(x.expected)}</span>
            </li>
          ))}
      </ol>
    </section>
  );
}

/** Natija (T-339): ball, to'g'ri/xato/bo'sh, bo'limlar, o'rin; javoblar siyosat ruxsat bersa */
export function QuickResult({ r }: { r: QuickResultView }) {
  const g = r.grade;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">{r.title}</h1>
      {!g ? (
        <div className="card py-8 text-center" data-testid="result-hidden">
          <p className="font-bold">Test topshirildi ✓</p>
          <p className="text-sm text-hint">{r.resultHint}</p>
        </div>
      ) : (
        <section className="card space-y-3 text-center" data-testid="quick-score">
          <p className="text-4xl font-extrabold tabular-nums">
            {fmt(g.score)} <span className="text-xl text-hint">/ {fmt(g.maxScore)}</span>
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-hint/15">
            <div className="h-full bg-brand" style={{ width: `${g.percent}%` }} />
          </div>
          <p className="text-sm">
            ✅ {g.correct} toʻgʻri · ❌ {g.wrong} xato · ⬜ {g.blank} boʻsh
          </p>
          {r.rank && (
            <p className="text-sm font-semibold">
              🏆 {r.rank.of} ta ishtirokchidan {r.rank.place}-oʻrin
            </p>
          )}
          {g.sections.length > 1 && (
            <ul className="space-y-1 text-left text-sm">
              {g.sections.map((s, i) => (
                <li key={i} className="flex justify-between">
                  <span>{s.title || `${i + 1}-boʻlim`}</span>
                  <span className="tabular-nums">
                    {s.correct}/{s.total} · {fmt(s.score)} ball
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {g && !r.review && <p className="text-center text-sm text-hint">Toʻgʻri javoblar keyinroq ochiladi.</p>}
      {r.review && <Review r={r.review} />}
      <Link
        to="/quick"
        className="tap flex h-12 items-center justify-center rounded-xl border border-hint/25 font-semibold"
      >
        Testlar
      </Link>
    </div>
  );
}
