import type { WeeklyResult } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { weeklyCard } from "../../lib/share-data";
import { formatStamp } from "../../lib/time";
import { Actions } from "../result/Actions";
import { Answers } from "../result/Answers";
import { itemCell } from "../result/cells";
import { ResultScreen, ScoreHero } from "../result/ResultScreen";
import { ShareResultButton } from "../ShareResultButton";
import { ResultItem } from "../test/ResultItem";
import { TutorPanel } from "../tutor/TutorPanel";
import { RankingCard } from "./RankingCard";
import { PhotoThumb } from "./SolutionPhotos";

type Item = WeeklyResult["items"][number];

/** BR-W04: to'g'ri javob yechim rasmisiz ball bermagan */
const unpaid = (i: Item) => i.noPhoto && i.result === "CORRECT" && i.points === 0;

/** Rasmlar va ustoz izohi; to'g'ri javob + rasm yo'q bo'lsa sarlavhaning o'zi aytadi */
function ItemExtras({ item, attemptId }: { item: Item; attemptId: string }) {
  return (
    <>
      {item.noPhoto && item.result !== "CORRECT" && (
        <p className="text-sm font-semibold text-danger">Yechim rasmi yoʻq: 0 ball</p>
      )}
      {!item.noPhoto && (
        <div className="flex flex-wrap gap-2">
          {item.photos.map((id, k) => (
            <PhotoThumb key={id} id={id} n={k + 1} />
          ))}
        </div>
      )}
      {item.feedback && (
        <p className="rounded-ctl bg-soft p-3 text-sm" data-testid="feedback">
          <b>Ustoz izohi: </b>
          {item.feedback}
        </p>
      )}
      {item.result !== "CORRECT" && (
        <TutorPanel
          label="Xatoni tushuntir"
          input={{ mode: "REVIEW", attemptId, questionId: item.question.id }}
        />
      )}
    </>
  );
}

export function WeeklyResultView({ r }: { r: WeeklyResult }) {
  const qc = useQueryClient();
  return (
    <ResultScreen
      title={r.title}
      sub={`Haftalik test${r.submittedAt ? `, ${formatStamp(r.submittedAt)}` : ""}`}
    >
      <ScoreHero testId="score" value={String(r.score)} max={String(r.total)}>
        {!r.submittedAt && <p>Test topshirilmagan: 0 ball</p>}
      </ScoreHero>
      <Answers cells={r.items.map((i) => itemCell(i, unpaid(i)))} />
      {r.submittedAt && <ShareResultButton card={() => weeklyCard(qc, r)} />}
      <RankingCard path={`/weekly/${r.weeklyTestId}/ranking`} heading="Reyting" />
      <ol className="flex flex-col gap-2.5">
        {r.items.map((item, i) => (
          <ResultItem
            key={item.question.id}
            item={item}
            n={i + 1}
            zero={unpaid(item) ? "Yechim rasmi yoʻq · 0 ball" : undefined}
          >
            <ItemExtras item={item} attemptId={r.id} />
          </ResultItem>
        ))}
      </ol>
      <Actions items={[{ to: "/weekly", icon: "list", title: "Haftalik testlar" }]} />
    </ResultScreen>
  );
}
