import type { StaffCard } from "@samarqand/shared";
import { Segment } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BackFrom, BackLink } from "../components/BackNav";
import { StaffAccess } from "../components/staff/StaffAccess";
import { StaffHead } from "../components/staff/StaffHead";
import { StaffOverview } from "../components/staff/StaffOverview";
import { StaffSalary } from "../components/staff/StaffSalary";
import { Bleed } from "../components/today/LinkRow";
import { ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { tashkentToday } from "../lib/groups";

type Tab = "overview" | "salary" | "access";
const TABS: { value: Tab; label: string }[] = [
  { value: "overview", label: "Umumiy" },
  { value: "salary", label: "Oylik" },
  { value: "access", label: "Ruxsatlar" },
];
const TEACHER_TABS = TABS.filter((t) => t.value !== "salary");
const tabOf = (v: string | null): Tab => TABS.find((t) => t.value === v)?.value ?? "overview";

function Card({ c, onMonth }: { c: StaffCard; onMonth: (m: string) => void }) {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const current = tashkentToday().slice(0, 7);
  const [salaryMonth, setSalaryMonth] = useState(current);
  const teacher = c.staff.role === "TEACHER";
  const tab = teacher && params.get("tab") === "salary" ? "overview" : tabOf(params.get("tab"));
  const open = (t: Tab) => setParams(t === "overview" ? {} : { tab: t }, { replace: true });
  return (
    <BackFrom label={c.staff.name}>
      <StaffHead r={c.staff} onPay={() => open("salary")} />
      <Segment
        label="Xodim boʻlimlari"
        className="mx-4 md:mx-0"
        options={teacher ? TEACHER_TABS : TABS}
        value={tab}
        onChange={open}
      />
      {tab === "overview" && <StaffOverview c={c} month={c.activity.month} onMonth={onMonth} />}
      {tab === "salary" && (
        <StaffSalary c={c} current={current} month={salaryMonth} onMonth={setSalaryMonth} />
      )}
      {tab === "access" && <StaffAccess r={c.staff} onRemoved={() => nav("/settings?bolim=yordamchi")} />}
    </BackFrom>
  );
}

/** Yordamchi kartasi (t1218): kimligi va tez amallar, ostida "Umumiy", "Oylik", "Ruxsatlar" (?tab=) */
export function StaffPage() {
  const { id = "" } = useParams();
  const [month, setMonth] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["staff-card", id, month],
    queryFn: () => api.get<StaffCard>(`/admin/staff/${id}/card${month ? `?month=${month}` : ""}`),
    placeholderData: (prev) => prev,
  });
  return (
    <Bleed className="lg:max-w-2xl">
      <div className="px-4 md:px-0">
        <BackLink to="/settings?bolim=yordamchi" label="Yordamchilar" />
      </div>
      {q.isPending && <SkeletonList rows={3} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && <Card key={id} c={q.data} onMonth={setMonth} />}
    </Bleed>
  );
}
