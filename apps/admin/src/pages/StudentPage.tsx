import type { AdminStudentCard } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { StudentOverview, type StudentTab } from "../components/student/Overview";
import { StudentParents } from "../components/student/Parents";
import { StudentSettings } from "../components/student/Settings";
import { Tabs, tabsOf } from "../components/student/Tabs";
import { BillingTab } from "../components/students/BillingTab";
import { OfflineSection, SchoolSection } from "../components/students/CardSections";
import { MocksSection, WeeklySection } from "../components/students/HistorySections";
import { StudentCard } from "../components/students/StudentCard";
import { EmptyState, ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { downloadTable } from "../lib/download";
import { studentResultRows } from "../lib/results-export";
import { ExportButton } from "../components/ExportButton";
import { BackFrom, BackLink } from "../components/BackNav";

function Results({ c }: { c: AdminStudentCard }) {
  if (!c.weekly.length && !c.mocks.length && !c.offline.length)
    return (
      <EmptyState
        title="Natija hali yoʻq"
        hint="Haftalik test, mock yoki offline test topshirgach shu yerda chiqadi"
      />
    );
  const name = c.student.fullName ?? c.student.telegramName;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex justify-end lg:col-span-2">
        <ExportButton onExport={(f) => downloadTable(f, `${name} natijalari`, studentResultRows(c))} />
      </div>
      <WeeklySection c={c} />
      <MocksSection c={c} />
      <OfflineSection c={c} />
    </div>
  );
}

function Body({ c, tab, open }: { c: AdminStudentCard; tab: StudentTab; open: (t: StudentTab) => void }) {
  if (tab === "results") return <Results c={c} />;
  if (tab === "attendance") return <SchoolSection c={c} />;
  if (tab === "billing") return <BillingTab c={c} />;
  if (tab === "parents") return <StudentParents c={c} />;
  if (tab === "settings") return <StudentSettings c={c} />;
  return <StudentOverview c={c} open={open} />;
}

/** O'quvchi sahifasi (T-068, T-187, T-299): tepada kimligi, ostida bo'limlar; bo'lim URL'da (?tab=) */
export function StudentPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const card = useQuery({
    queryKey: ["student", id],
    queryFn: () => api.get<AdminStudentCard>(`/admin/students/${id}`),
  });
  const open = (t: StudentTab) => {
    setParams(t === "overview" ? {} : { tab: t }, { replace: true, state });
    window.scrollTo({ top: 0 });
  };
  return (
    <div className="space-y-4">
      <BackLink to="/students" label="Bot foydalanuvchilar" />
      {card.isPending && <SkeletonList rows={3} />}
      {card.isError && <ErrorState message={card.error.message} onRetry={() => card.refetch()} />}
      {card.data && (
        <BackFrom label={card.data.student.fullName ?? card.data.student.telegramName}>
          <StudentCard s={card.data.student} />
          <Page c={card.data} asked={params.get("tab")} open={open} />
        </BackFrom>
      )}
    </div>
  );
}

function Page({
  c,
  asked,
  open,
}: {
  c: AdminStudentCard;
  asked: string | null;
  open: (t: StudentTab) => void;
}) {
  const tabs = tabsOf(c);
  const tab = tabs.find((t) => t.id === asked)?.id ?? "overview";
  return (
    <>
      <Tabs tabs={tabs} value={tab} onChange={open} />
      <Body c={c} tab={tab} open={open} />
    </>
  );
}
