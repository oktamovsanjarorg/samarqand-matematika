import type { AttemptResult, AttemptView } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router-dom";
import { Actions, type Action } from "../components/result/Actions";
import { Answers } from "../components/result/Answers";
import { itemCell } from "../components/result/cells";
import { ResultScreen, ScoreHero } from "../components/result/ResultScreen";
import { ErrorState, TestSkeleton } from "../components/states";
import { ResultItem } from "../components/test/ResultItem";
import { useBackButton } from "../hooks/useBackButton";
import { api } from "../lib/api";
import { formatStamp } from "../lib/time";

function actions(r: AttemptResult): Action[] {
  const wrong = r.items.filter((i) => i.result === "WRONG").length;
  const test = `/topics/${r.topicId}/test`;
  return [
    ...(wrong
      ? [{ to: `${test}?mistakes=1`, icon: "retry", title: `Shu ${wrong} ta xatoni qayta ishlash` } as const]
      : []),
    { to: test, icon: "list", title: "Qayta ishlash" },
    { to: "/tutor", icon: "ai", title: "AI yordamchi bilan takrorlash" },
    { to: "/practice", icon: "results", title: "Darslar" },
  ];
}

function Result({ r }: { r: AttemptResult }) {
  const manual = r.total - r.checkable;
  const percent = r.checkable ? Math.round((r.correct / r.checkable) * 100) : 0;
  return (
    <ResultScreen title={r.topicTitle} sub={`Mavzu testi, ${formatStamp(r.submittedAt)}`}>
      <ScoreHero
        testId="score"
        label="Toʻgʻri javoblar"
        value={r.checkable ? String(r.correct) : "—"}
        max={r.checkable ? String(r.checkable) : undefined}
      >
        {r.checkable > 0 && <p>{percent}%</p>}
        {manual > 0 && <p className="text-sub">Ustoz tekshiradi: {manual} ta savol</p>}
      </ScoreHero>
      <Answers cells={r.items.map((i) => itemCell(i))} />
      <ol className="flex flex-col gap-2.5">
        {r.items.map((item, i) => (
          <ResultItem key={item.question.id} item={item} n={i + 1} />
        ))}
      </ol>
      <Actions items={actions(r)} />
    </ResultScreen>
  );
}

export function AttemptResultPage() {
  const { id = "" } = useParams();
  useBackButton("/practice");
  const q = useQuery({
    queryKey: ["attempt", id],
    queryFn: () => api<AttemptView | AttemptResult>(`/attempts/${id}`),
  });
  if (q.error) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (!q.data) return <TestSkeleton />;
  if (q.data.status === "OPEN") return <Navigate to={`/topics/${q.data.topicId}/test`} replace />;
  return <Result r={q.data} />;
}
