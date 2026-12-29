import type { MockResult } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { mockCard } from "../../lib/share-data";
import { formatStamp } from "../../lib/time";
import { Actions } from "../result/Actions";
import { Answers } from "../result/Answers";
import { itemCell } from "../result/cells";
import { ResultScreen, ScoreHero } from "../result/ResultScreen";
import { Sections, type SectionRow } from "../result/Sections";
import { ShareResultButton } from "../ShareResultButton";
import { ResultItem } from "../test/ResultItem";

const sectionRows = (r: MockResult): SectionRow[] =>
  r.sections.map((s) => ({
    title: s.title,
    ratio: `${s.correct}/${s.total}`,
    value: `${s.raw}/${s.maxRaw}`,
    percent: s.maxRaw ? Math.round((s.raw / s.maxRaw) * 100) : 0,
  }));

/** Oyna yopilgach: shkala balli (taxminiy, BR-M05), daraja, bo'limlar va savollar */
export function MockResultView({ r }: { r: MockResult }) {
  const qc = useQueryClient();
  return (
    <ResultScreen
      title={r.title}
      sub={`Sinov imtihoni${r.submittedAt ? `, ${formatStamp(r.submittedAt)}` : ""}`}
    >
      <ScoreHero testId="mock-score" value={String(r.scaled)} max={String(r.scaleMax)}>
        <p className="font-semibold">{r.grade ? `Daraja: ${r.grade}` : "Daraja yoʻq"}</p>
        <p className="text-sub">
          {r.submittedAt ? `Xom ball ${r.raw}/${r.maxRaw}` : "Mock ishlanmagan: 0 ball"}
          {r.approx && " · dastlabki ball (ishtirokchilar kam)"}
        </p>
      </ScoreHero>
      <Answers cells={r.items.map((i) => itemCell(i))} />
      <Sections rows={sectionRows(r)} testId="mock-sections" />
      {r.submittedAt && <ShareResultButton card={() => mockCard(qc, r)} />}
      <ol className="flex flex-col gap-2.5">
        {r.items.map((item, i) => (
          <ResultItem key={item.question.id} item={item} n={i + 1}>
            <p className="text-sm text-hint">
              {r.sections[item.section]?.title} · {item.points} ball
            </p>
          </ResultItem>
        ))}
      </ol>
      <Actions items={[{ to: "/mocks", icon: "list", title: "Mocklar" }]} />
    </ResultScreen>
  );
}
