import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { QuickIntro } from "../components/quick/QuickIntro";
import { QuickResult } from "../components/quick/QuickResult";
import { QuickRunner } from "../components/quick/QuickRunner";
import { ErrorState, TestSkeleton } from "../components/states";
import { useBackButton } from "../hooks/useBackButton";
import { QUICK_LIST, getAttempt, getResult, useQuickList } from "../lib/quick";

function Attempt({ id }: { id: string }) {
  const qc = useQueryClient();
  const a = useQuery({
    queryKey: ["quick-attempt", id],
    queryFn: () => getAttempt(id),
    staleTime: 0,
    gcTime: 0,
  });
  const done = !!a.data?.submitted;
  const r = useQuery({
    queryKey: ["quick-result", id],
    queryFn: () => getResult(id),
    enabled: done,
    staleTime: 0,
  });
  if (a.error) return <ErrorState message={a.error.message} onRetry={() => a.refetch()} />;
  if (!a.data || (done && !r.data))
    return r.error ? <ErrorState message={r.error.message} /> : <TestSkeleton />;
  if (done && r.data) return <QuickResult r={r.data} />;
  return (
    <QuickRunner
      v={a.data}
      skew={Date.parse(a.data.serverNow) - a.dataUpdatedAt}
      onDone={() => {
        void qc.invalidateQueries({ queryKey: ["quick-attempt", id] });
        void qc.invalidateQueries({ queryKey: QUICK_LIST });
      }}
    />
  );
}

/** Tez test: oldi, yechish yoki natija (T-338, T-339) */
export function QuickTestPage() {
  const { id = "" } = useParams();
  useBackButton("/practice");
  const list = useQuickList();
  if (list.error) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data) return <TestSkeleton />;
  const t = list.data.find((x) => x.id === id);
  if (!t) return <ErrorState message="Test topilmadi yoki sizga ochilmagan" />;
  return t.attempt ? <Attempt id={t.attempt.id} /> : <QuickIntro t={t} />;
}
