import { weakestSection, type StudentOfflineDetail } from "@samarqand/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { Actions } from "../components/result/Actions";
import { Answers } from "../components/result/Answers";
import { offlineCell } from "../components/result/cells";
import { ResultScreen, ScoreHero } from "../components/result/ResultScreen";
import { Sections, type SectionRow } from "../components/result/Sections";
import { ShareResultButton } from "../components/ShareResultButton";
import { ErrorState, TestSkeleton } from "../components/states";
import { useBackButton } from "../hooks/useBackButton";
import { api } from "../lib/api";
import { simpleCard } from "../lib/share-data";
import { uzDay } from "../lib/today";
import { useAuth } from "../store/auth";

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));

const sectionRows = (r: StudentOfflineDetail): SectionRow[] =>
  r.sections.map((s) => ({
    title: s.title,
    ratio: `${s.correct}/${s.max}`,
    value: `${num(s.points)} ball`,
    percent: s.percent,
  }));

function Score({ r }: { r: StudentOfflineDetail }) {
  return (
    <ScoreHero testId="offline-summary" value={num(r.score)} max={String(r.scaleMax)}>
      <p className="font-semibold">
        {r.participants} kishidan {r.place}-oʻrin, oʻrtacha {num(r.avgPercent)}%
      </p>
      <p className="text-sub">
        {num(r.percent)}%{r.grade ? ` · daraja ${r.grade}` : ""} · {r.correct} toʻgʻri · {r.wrong} xato ·{" "}
        {r.blank} boʻsh
        {r.approx && " · dastlabki ball (ishtirokchilar kam)"}
      </p>
    </ScoreHero>
  );
}

/** Ulashish va AI faqat o'quvchida: ota-ona natijani ko'radi, xolos */
function StudentActions({ r, weak }: { r: StudentOfflineDetail; weak?: string }) {
  const qc = useQueryClient();
  const card = {
    kicker: "Qogʻozda",
    title: r.title,
    big: `${num(r.score)}/${r.scaleMax}`,
    sub: `${r.participants} kishidan ${r.place}-oʻrin`,
  };
  return (
    <>
      <ShareResultButton card={() => simpleCard(qc, card)} />
      <Actions
        items={[
          {
            to: "/tutor",
            icon: "ai",
            title: weak ? `«${weak}» boʻlimini AI bilan takrorlash` : "AI yordamchi bilan takrorlash",
          },
          { to: "/results", icon: "results", title: "Hamma natijalar" },
        ]}
      />
    </>
  );
}

function Result({ r, parent }: { r: StudentOfflineDetail; parent: boolean }) {
  const weak = weakestSection(r.sections);
  return (
    <ResultScreen title={r.title} sub={`Qogʻozda, ${uzDay(r.date)}`}>
      <Score r={r} />
      <Answers cells={[...r.answers].map(offlineCell)} notes={r.points.map(num)} />
      <Sections
        testId="offline-sections"
        rows={sectionRows(r)}
        weak={weak ? `Eng zaif boʻlim: ${weak.title} · ${weak.correct}/${weak.max}` : undefined}
      />
      {!parent && <StudentActions r={r} weak={weak?.title} />}
    </ResultScreen>
  );
}

/** Offline test natijasi: ball, daraja, o'rin, fan bo'limlari, har savol (T-184). Ota-ona ham ko'radi */
export function OfflineResultPage() {
  const { id = "" } = useParams();
  const parent = useAuth((s) => s.user?.role === "PARENT");
  useBackButton(parent ? "/" : "/results");
  const q = useQuery({
    queryKey: ["offline-result", id],
    queryFn: () => api<StudentOfflineDetail>(`/me/offline-results/${id}`),
  });
  if (q.error) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (!q.data) return <TestSkeleton />;
  return <Result r={q.data} parent={parent} />;
}
