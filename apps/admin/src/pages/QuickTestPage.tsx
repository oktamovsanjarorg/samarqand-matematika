import type { AdminQuickTestDetail } from "@samarqand/shared";
import { Chips, Segment } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { BankQuestions } from "../components/quick/BankQuestions";
import { KeyEditor } from "../components/quick/KeyEditor";
import { PagesEditor } from "../components/quick/PagesEditor";
import { PublishFoot } from "../components/quick/PublishFoot";
import { QuickResults } from "../components/quick/QuickResults";
import { QuickSettings } from "../components/quick/QuickSettings";
import { QuickStats } from "../components/quick/QuickStats";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { WINDOW_LABELS } from "../lib/quick";

type Tab = "key" | "file" | "settings" | "results";

/** Natijalar: o'quvchilar yoki savollar bo'yicha (T-340) */
function Results({ t }: { t: AdminQuickTestDetail }) {
  const [view, setView] = useState<"students" | "questions">("students");
  return (
    <>
      <Chips
        label="Natija koʻrinishi"
        options={[
          { value: "students", label: "Oʻquvchilar" },
          { value: "questions", label: "Savollar" },
        ]}
        value={view}
        onChange={setView}
      />
      {view === "students" ? <QuickResults id={t.id} title={t.title} /> : <QuickStats id={t.id} />}
    </>
  );
}

function Body({ t }: { t: AdminQuickTestDetail }) {
  const [tab, setTab] = useState<Tab>(
    t.publishedAt ? "results" : t.key.some((k) => !k) || t.bank.length ? "key" : "file",
  );
  // Nashr tugmasi va natijasi tab almashganda ham bitta joyda turadi
  const publish = <PublishFoot t={t} />;
  return (
    <>
      <Segment
        label="Test boʻlimlari"
        options={[
          { value: "key", label: "Kalit" },
          { value: "file", label: t.bank.length ? "Savollar" : "Fayl" },
          { value: "settings", label: "Sozlash" },
          { value: "results", label: t.submitted ? `Natijalar (${t.submitted})` : "Natijalar" },
        ]}
        value={tab}
        onChange={setTab}
        className="mx-4 md:mx-0"
      />
      {tab === "key" && (
        <KeyEditor key={`${t.questionCount}:${JSON.stringify(t.sections)}`} t={t} footer={publish} />
      )}
      {tab === "file" && (
        <>
          {t.bank.length ? (
            <div className="px-4 md:px-0">
              <BankQuestions t={t} />
            </div>
          ) : (
            <PagesEditor t={t} />
          )}
          {publish}
        </>
      )}
      {tab === "settings" && <QuickSettings t={t} />}
      {tab === "results" && <Results t={t} />}
    </>
  );
}

/** R-10 (panel-15): ilovadagi test: kalit, fayl, sozlash va natijalar */
export function QuickTestPage() {
  const { id = "" } = useParams();
  const q = useQuery({
    queryKey: ["quick", id],
    queryFn: () => api.get<AdminQuickTestDetail>(`/admin/quick-tests/${id}`),
  });
  const t = q.data;
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to="/tests" label="Testlar" />
      </div>
      {q.isPending && <SkeletonList rows={3} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {t && (
        <>
          <PageHead
            title={t.title}
            sub={`Ilovada, ${t.questionCount} ta savol · ${WINDOW_LABELS[t.window]}`}
          />
          <Body t={t} />
        </>
      )}
    </Bleed>
  );
}
