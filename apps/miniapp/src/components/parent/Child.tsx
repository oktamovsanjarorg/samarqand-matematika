import type { ChildSummary, ChildView } from "@samarqand/shared";
import { Segment } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useChildProgress } from "../../lib/parent";
import { ErrorState } from "../states";
import { AttendanceTab } from "./AttendanceTab";
import { ChildHeader } from "./ChildHeader";
import { LessonHero } from "./LessonHero";
import { Overview } from "./Overview";
import { Loading } from "./ParentScreen";
import { TestsTab } from "./TestsTab";

/** Manzildagi bo'lim nomlari bot xabarlaridagi "Batafsil" havolasi bilan bir xil */
export const CHILD_TABS = [
  { value: "umumiy", label: "Umumiy" },
  { value: "natijalar", label: "Testlar" },
  { value: "davomat", label: "Davomat" },
] as const;
export type ChildTab = (typeof CHILD_TABS)[number]["value"];

export const useChildSummary = (studentId: string) =>
  useQuery({
    queryKey: ["child", studentId],
    queryFn: () => api<ChildSummary>(`/me/children/${studentId}`),
  });

interface Props {
  child: ChildView;
  others: ChildView[];
  tab: ChildTab;
  onTab: (t: ChildTab) => void;
  onPick: (studentId: string) => void;
}

function Body({ s, id, tab }: { s: ChildSummary; id: string; tab: ChildTab }) {
  const progress = useChildProgress(id);
  if (progress.isError && !progress.data)
    return <ErrorState message={progress.error.message} onRetry={() => void progress.refetch()} />;
  if (tab === "umumiy") return <Overview s={s} d={progress.data} studentId={id} />;
  if (!progress.data) return <div className="skeleton mx-4 h-64" aria-busy="true" />;
  return tab === "natijalar" ? <TestsTab s={s} d={progress.data} /> : <AttendanceTab d={progress.data} />;
}

/** Farzand sahifasi (T-069, T-303, T-350): bugungi dars, keyin bo'limlar */
export function Child({ child, others, tab, onTab, onPick }: Props) {
  const id = child.studentId;
  const q = useChildSummary(id);
  return (
    <section className="flex flex-col gap-2.5 pb-3.5" data-testid="child">
      <ChildHeader child={child} group={q.data?.group?.name} others={others} onPick={onPick} />
      {q.isPending && <Loading />}
      {q.isError && !q.data && <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />}
      {q.data && (
        <>
          {tab === "umumiy" && <LessonHero s={q.data} />}
          <Segment
            options={[...CHILD_TABS]}
            value={tab}
            onChange={onTab}
            label="Farzand boʻlimlari"
            className="mx-4"
          />
          <Body s={q.data} id={id} tab={tab} />
        </>
      )}
    </section>
  );
}
