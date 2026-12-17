import type { AdminGroupDetail } from "@samarqand/shared";
import { Segment, type SegmentOption } from "@samarqand/ui";
import { useParams, useSearchParams } from "react-router-dom";
import { BackFrom, BackLink } from "../components/BackNav";
import { AddStudents } from "../components/groups/AddStudents";
import { Attendance } from "../components/groups/Attendance";
import { AttendanceMonthReport } from "../components/groups/AttendanceMonth";
import { GroupMembers } from "../components/groups/GroupMembers";
import { GroupResults } from "../components/groups/GroupResults";
import { GroupSettings } from "../components/groups/GroupSettings";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { ErrorState, SkeletonList } from "../components/ui";
import { scheduleText } from "../lib/group-schedule";
import { useGroup } from "../lib/groups";

type Tab = "davomat" | "oquvchilar" | "natijalar" | "sozlash";

const TABS: SegmentOption<Tab>[] = [
  { value: "davomat", label: "Davomat" },
  { value: "oquvchilar", label: "Oʻquvchilar" },
  { value: "natijalar", label: "Natijalar" },
  { value: "sozlash", label: "Sozlash" },
];

const tabOf = (v: string | null): Tab => TABS.find((t) => t.value === v)?.value ?? "davomat";

function Body({ g, tab }: { g: AdminGroupDetail; tab: Tab }) {
  if (tab === "oquvchilar")
    return (
      <>
        <GroupMembers g={g} />
        <AddStudents groupId={g.id} />
      </>
    );
  if (tab === "natijalar") return <GroupResults name={g.name} />;
  if (tab === "sozlash") return <GroupSettings g={g} />;
  return <AttendanceTab g={g} />;
}

const VIEW = "tap inline-flex min-h-11 items-center px-1 text-sub font-semibold text-link";

/** R-07 (panel-04, panel-05): kunlik varaq yoki oylik panjara (`?jadval=oy`), bitta havola bilan almashadi */
function AttendanceTab({ g }: { g: AdminGroupDetail }) {
  const [params, setParams] = useSearchParams();
  if (params.get("jadval") !== "oy")
    return (
      <Attendance
        groupId={g.id}
        side={
          <button
            type="button"
            className={VIEW}
            onClick={() => setParams({ jadval: "oy" }, { replace: true })}
          >
            Oylik jadval
          </button>
        }
      />
    );
  return (
    <>
      <div className="flex justify-end px-4 md:px-0">
        <button type="button" className={VIEW} onClick={() => setParams({}, { replace: true })}>
          Kunlik varaq
        </button>
      </div>
      <AttendanceMonthReport groupId={g.id} groupName={g.name} />
    </>
  );
}

/**
 * R-07 (panel-04, panel-06): guruh sahifasi to'rt bo'limda: Davomat (birinchi, eng ko'p ishlatiladi),
 * Oʻquvchilar, Natijalar, Sozlash. Bo'lim manzilda (`?bolim=`): orqaga qaytilganda o'sha bo'lim ochiladi
 */
export function GroupPage() {
  const { id = "" } = useParams();
  const g = useGroup(id);
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get("bolim"));
  const choose = (t: Tab) => setParams(t === "davomat" ? {} : { bolim: t }, { replace: true });
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to="/groups" label="Guruhlar" />
      </div>
      {g.isPending && <SkeletonList rows={3} />}
      {g.isError && <ErrorState message={g.error.message} onRetry={() => g.refetch()} />}
      {g.data && (
        <BackFrom label={g.data.name}>
          <PageHead title={g.data.name} sub={scheduleText(g.data.schedule)} />
          <Segment
            label="Guruh boʻlimlari"
            options={TABS}
            value={tab}
            onChange={choose}
            className="mx-4 md:mx-0"
          />
          <Body g={g.data} tab={tab} />
        </BackFrom>
      )}
    </Bleed>
  );
}
