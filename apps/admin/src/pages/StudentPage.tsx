import type { AdminStudentCard } from "@samarqand/shared";
import { Segment } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { BackFrom, BackLink } from "../components/BackNav";
import { CashSheet } from "../components/billing/CashSheet";
import { ExportButton } from "../components/ExportButton";
import { StudentHead } from "../components/student/Head";
import { StudentOverview } from "../components/student/Overview";
import { StudentParents, StudentView } from "../components/student/Parents";
import { StudentSettings } from "../components/student/Settings";
import { STUDENT_TABS, tabOf, type StudentTab } from "../components/student/Tabs";
import { BillingTab } from "../components/students/BillingTab";
import { OfflineSection } from "../components/students/CardSections";
import { MocksSection, WeeklySection } from "../components/students/HistorySections";
import { SchoolSection } from "../components/students/SchoolSection";
import { Bleed } from "../components/today/LinkRow";
import { EmptyState, ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { downloadTable } from "../lib/download";
import { notify } from "../lib/notice";
import { fetchStudentDetails, studentDetailRows } from "../lib/results-detail";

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
    <>
      <div className="flex justify-end px-4 md:px-0">
        <ExportButton
          onExport={(f) =>
            void fetchStudentDetails(c).then(
              (d) => downloadTable(f, `${name} natijalari`, studentDetailRows(c, d)),
              (e: Error) => notify({ text: e.message, tone: "danger" }),
            )
          }
        />
      </div>
      <WeeklySection c={c} />
      <MocksSection c={c} />
      <OfflineSection c={c} />
    </>
  );
}

interface BodyProps {
  c: AdminStudentCard;
  tab: StudentTab;
  open: (t: StudentTab) => void;
  onPay: () => void;
}

function Body({ c, tab, open, onPay }: BodyProps) {
  if (tab === "results") return <Results c={c} />;
  if (tab === "attendance") return <SchoolSection c={c} />;
  if (tab === "billing") return <BillingTab c={c} onPay={onPay} />;
  if (tab === "family")
    return (
      <>
        <StudentParents c={c} />
        <StudentSettings c={c} />
      </>
    );
  return <StudentOverview c={c} open={open} />;
}

function Card({ c }: { c: AdminStudentCard }) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const [paying, setPaying] = useState(false);
  const s = c.student;
  const name = s.fullName ?? s.telegramName;
  const open = (t: StudentTab) => {
    setParams(t === "overview" ? {} : { tab: t }, { replace: true, state });
    window.scrollTo({ top: 0 });
  };
  const tab = tabOf(params.get("tab"));
  return (
    <BackFrom label={name}>
      <StudentHead s={s} onPay={() => setPaying(true)} />
      <StudentView studentId={s.id} />
      <Segment
        label="Oʻquvchi boʻlimlari"
        className="mx-4 md:mx-0"
        options={STUDENT_TABS}
        value={tab}
        onChange={open}
      />
      <Body c={c} tab={tab} open={open} onPay={() => setPaying(true)} />
      <CashSheet
        student={paying ? { id: s.id, name, groupName: s.groupName, paidUntil: c.paidUntil } : null}
        onClose={() => setPaying(false)}
      />
    </BackFrom>
  );
}

/** O'quvchi sahifasi (T-068, T-187, T-299, R-08 panel-08): kimligi va amallar, ostida bo'limlar (?tab=) */
export function StudentPage() {
  const { id = "" } = useParams();
  const card = useQuery({
    queryKey: ["student", id],
    queryFn: () => api.get<AdminStudentCard>(`/admin/students/${id}`),
  });
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to="/students" label="Bot foydalanuvchilar" />
      </div>
      {card.isPending && <SkeletonList rows={3} />}
      {card.isError && <ErrorState message={card.error.message} onRetry={() => card.refetch()} />}
      {card.data && <Card c={card.data} />}
    </Bleed>
  );
}
