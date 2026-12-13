import type { StudentQuickRow } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { QuickResult } from "../components/quick/QuickResult";
import { QuickRunner } from "../components/quick/QuickRunner";
import { ErrorState, TestSkeleton } from "../components/states";
import { useBackButton } from "../hooks/useBackButton";
import { QUICK_LIST, getAttempt, getResult, startQuick, useQuickList } from "../lib/quick";
import { formatStamp } from "../lib/time";

/** Test oldi: nima kutilyapti, qancha vaqt; boshlash tugmasi */
function Intro({ t }: { t: StudentQuickRow }) {
  const qc = useQueryClient();
  const start = useMutation({
    mutationFn: () => startQuick(t.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUICK_LIST }),
  });
  const can = t.window === "open";
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">{t.title}</h1>
      <ul className="card space-y-1 text-sm">
        <li>📝 {t.questionCount} ta savol</li>
        <li>
          ⏱ {t.durationMin ? `${t.durationMin} daqiqa, boshlagan zahoti vaqt ketadi` : "Vaqt cheklanmagan"}
        </li>
        {t.closesAt && <li>🔒 Yopiladi: {formatStamp(t.closesAt)}</li>}
        <li>☝️ Bir marta topshiriladi. Javoblar har belgilashda saqlanadi</li>
      </ul>
      {t.window === "upcoming" && t.opensAt && (
        <p className="card text-center text-sm">
          Test <b>{formatStamp(t.opensAt)}</b> da ochiladi
        </p>
      )}
      {t.window === "closed" && <p className="card text-center text-sm">Test yopilgan</p>}
      {can && (
        <button
          type="button"
          onClick={() => start.mutate()}
          disabled={start.isPending}
          className="tap h-12 w-full rounded-xl bg-brand font-semibold text-white"
        >
          Boshlash
        </button>
      )}
      {start.error && <p className="text-sm text-danger">{start.error.message}</p>}
    </div>
  );
}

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
  useBackButton("/quick");
  const list = useQuickList();
  if (list.error) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data) return <TestSkeleton />;
  const t = list.data.find((x) => x.id === id);
  if (!t) return <ErrorState message="Test topilmadi yoki sizga ochilmagan" />;
  return t.attempt ? <Attempt id={t.attempt.id} /> : <Intro t={t} />;
}
