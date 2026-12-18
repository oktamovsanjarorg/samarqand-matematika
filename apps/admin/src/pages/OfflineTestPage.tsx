import { Segment } from "@samarqand/ui";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { ResultsList } from "../components/offline/ResultsList";
import { Overview } from "../components/offline/view/Overview";
import { Questions } from "../components/offline/view/Questions";
import { usePrevious } from "../components/offline/view/usePrevious";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { ErrorState, SkeletonList } from "../components/ui";
import { fmtDay, useOfflineTest } from "../lib/offline";

type Tab = "overview" | "students" | "questions";

/** R-10 (panel-16): bitta qog'ozdagi test: Umumiy, Oʻquvchilar, Savollar (T-183) */
export function OfflineTestPage() {
  const { id = "" } = useParams();
  const q = useOfflineTest(id);
  const [tab, setTab] = useState<Tab>("overview");
  const t = q.data;
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to="/tests" label="Testlar" />
      </div>
      {q.isPending && <SkeletonList rows={4} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {t && <Loaded t={t} tab={tab} setTab={setTab} />}
    </Bleed>
  );
}

function Loaded(p: {
  t: NonNullable<ReturnType<typeof useOfflineTest>["data"]>;
  tab: Tab;
  setTab: (t: Tab) => void;
}) {
  const { t } = p;
  const prev = usePrevious(t);
  return (
    <>
      <PageHead
        title={t.title}
        sub={`${[t.groupName, fmtDay(t.date)].filter(Boolean).join(", ")} · ${t.questionCount} savol · ${t.matched}/${t.count} moslangan`}
      />
      <Segment
        label="Test boʻlimlari"
        options={[
          { value: "overview", label: "Umumiy" },
          { value: "students", label: "Oʻquvchilar" },
          { value: "questions", label: "Savollar" },
        ]}
        value={p.tab}
        onChange={p.setTab}
        className="mx-4 md:mx-0"
      />
      {p.tab === "overview" && <Overview t={t} prev={prev} />}
      {p.tab === "students" && <ResultsList t={t} prev={prev} />}
      {p.tab === "questions" && <Questions t={t} />}
    </>
  );
}
