import type { QuickExpected, QuickGrade, QuickResultView } from "@samarqand/shared";
import { Block, cx, Note } from "@samarqand/ui";
import { useQueryClient } from "@tanstack/react-query";
import { simpleCard } from "../../lib/share-data";
import { formatStamp } from "../../lib/time";
import { Actions } from "../result/Actions";
import { Answers } from "../result/Answers";
import { quickCell } from "../result/cells";
import { ResultScreen, ScoreHero } from "../result/ResultScreen";
import { Sections, type SectionRow } from "../result/Sections";
import { ShareResultButton } from "../ShareResultButton";

const fmt = (n: number) => String(n).replace(".", ",");
const shown = (k: QuickExpected) =>
  k.t === "void"
    ? "bekor qilingan"
    : k.t === "choice"
      ? k.v.join(" / ").toUpperCase()
      : k.t === "text"
        ? k.v[0]
        : k.v;
const STATE = { correct: "Toʻgʻri", wrong: "Xato", blank: "Boʻsh", void: "Bekor" } as const;

/** Javoblar: xato va bo'shlar tepada */
function Review({ r: rows }: { r: NonNullable<QuickResultView["review"]> }) {
  return (
    <Block title="Javoblar" flush>
      <ol className="divide-y divide-line" aria-label="Javoblar">
        {[...rows]
          .sort((a, b) => Number(a.state === "correct") - Number(b.state === "correct"))
          .map((x) => (
            <li key={x.q} className="flex items-center gap-2 px-4 py-2.5 text-sub" data-testid="review-row">
              <b className="w-7 tabular-nums">{x.q}</b>
              <span className="min-w-0 flex-1 break-words">
                Sizniki: {x.yours ? x.yours.toUpperCase() : "—"}
                <span className="block">Toʻgʻrisi: {shown(x.expected)}</span>
              </span>
              <span className={cx("font-semibold", x.state === "wrong" ? "text-danger" : "text-hint")}>
                {STATE[x.state]}
              </span>
            </li>
          ))}
      </ol>
    </Block>
  );
}

const sectionRows = (g: QuickGrade): SectionRow[] =>
  g.sections.length < 2
    ? []
    : g.sections.map((s, i) => ({
        title: s.title || `${i + 1}-boʻlim`,
        ratio: `${s.correct}/${s.total}`,
        value: `${fmt(s.score)} ball`,
        percent: s.total ? Math.round((s.correct / s.total) * 100) : 0,
      }));

function Grade({ r, g }: { r: QuickResultView; g: QuickGrade }) {
  const qc = useQueryClient();
  const place = r.rank ? `${r.rank.of} kishidan ${r.rank.place}-oʻrin` : null;
  const card = {
    kicker: "Test",
    title: r.title,
    big: `${fmt(g.score)}/${fmt(g.maxScore)}`,
    sub: place ?? "ball",
  };
  return (
    <>
      <ScoreHero testId="quick-score" value={fmt(g.score)} max={fmt(g.maxScore)}>
        {place && <p className="font-semibold">{place}</p>}
        <p className="text-sub">
          {g.correct} toʻgʻri · {g.wrong} xato · {g.blank} boʻsh
        </p>
      </ScoreHero>
      <Answers cells={[...(r.review ?? [])].sort((a, b) => a.q - b.q).map((x) => quickCell(x.state))} />
      <Sections rows={sectionRows(g)} testId="quick-sections" />
      <ShareResultButton card={() => simpleCard(qc, card)} />
    </>
  );
}

/** Natija (T-339): ball, o'rin, bo'limlar; javoblar siyosat ruxsat bersa */
export function QuickResult({ r }: { r: QuickResultView }) {
  const g = r.grade;
  return (
    <ResultScreen title={r.title} sub={`Ilovada, ${formatStamp(r.submittedAt)}`}>
      {g ? (
        <Grade r={r} g={g} />
      ) : (
        <ScoreHero testId="result-hidden" value="✓" label="Test topshirildi">
          <p>{r.resultHint}</p>
        </ScoreHero>
      )}
      {g && !r.review && (
        <div className="px-4">
          <Note>Toʻgʻri javoblar keyinroq ochiladi.</Note>
        </div>
      )}
      {r.review && <Review r={r.review} />}
      <Actions
        items={[
          { to: "/tutor", icon: "ai", title: "AI yordamchi bilan takrorlash" },
          { to: "/practice", icon: "list", title: "Testlar" },
        ]}
      />
    </ResultScreen>
  );
}
