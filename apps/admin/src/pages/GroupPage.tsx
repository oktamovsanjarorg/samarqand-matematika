import {
  matchesSearch,
  time,
  type AdminGroupDetail,
  type GroupStudent,
  type SortOption,
} from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, X } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AddStudents } from "../components/groups/AddStudents";
import { DeleteGroup } from "../components/groups/DeleteGroup";
import { GroupPrice } from "../components/groups/GroupPrice";
import { MemberPay, useGroupPaid } from "../components/groups/MemberPay";
import { Attendance } from "../components/groups/Attendance";
import { AttendanceMonthReport } from "../components/groups/AttendanceMonth";
import { Button, ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { useGroup } from "../lib/groups";
import { usePermissions } from "../lib/permissions";
import { loadSession } from "../lib/session";
import { BackFrom, BackLink, StudentLink } from "../components/BackNav";
import { ScheduleHint } from "../components/groups/ScheduleHint";
import { SearchBox } from "../components/SearchBox";
import { SortMenu } from "../components/SortMenu";
import { useSort } from "../lib/sort";

type Member = { s: GroupStudent; n: number };
/** Server a'zolarni ism bo'yicha beradi: tartib raqami shu ro'yxatdagi o'rni */
const NAME_SORTS: SortOption<Member>[] = [
  { id: "name", label: "Ism-familiya", value: (m) => m.s.name, dir: "asc" },
];

/** T-320: a'zolarni saralash; obuna variantlari faqat to'lov huquqi borga (obuna holati shunda keladi) */
function memberSorts(paid: Map<string, string | null> | null): SortOption<Member>[] {
  if (!paid) return NAME_SORTS;
  return [
    ...NAME_SORTS,
    { id: "debt", label: "Toʻlamaganlar birinchi", value: (m) => Boolean(paid.get(m.s.id)), dir: "asc" },
    { id: "paid", label: "Obuna tugashi", value: (m) => time(paid.get(m.s.id)), dir: "asc" },
  ];
}

const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";

/** Guruh o'zgarganda ro'yxat va sahifa yangilanadi */
function useRefresh() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ["groups"] });
}

function Settings({ g }: { g: AdminGroupDetail }) {
  const [name, setName] = useState(g.name);
  const [schedule, setSchedule] = useState(g.schedule ?? "");
  const onSuccess = useRefresh();
  const save = useMutation({
    mutationFn: () => api.patch(`/admin/groups/${g.id}`, { name, schedule: schedule.trim() || null }),
    onSuccess,
  });
  const toggle = useMutation({
    mutationFn: () => api.patch(`/admin/groups/${g.id}`, { isActive: !g.isActive }),
    onSuccess,
  });
  return (
    <section className="card space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Guruh nomi"
          className={field}
        />
        <input
          value={schedule}
          onChange={(e) => setSchedule(e.target.value)}
          placeholder="Jadval"
          aria-label="Jadval"
          className={field}
        />
      </div>
      <ScheduleHint schedule={schedule} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save.mutate()} busy={save.isPending}>
          Saqlash
        </Button>
        <Button variant="ghost" onClick={() => toggle.mutate()} busy={toggle.isPending}>
          {g.isActive ? "Guruhni tugatish" : "Qayta ochish"}
        </Button>
        {loadSession()?.user.role === "TEACHER" && <DeleteGroup g={g} />}
      </div>
      <p className="text-xs text-hint">
        {g.isActive
          ? "Tugatilgan guruh boshqa sahifalardagi guruh tanlovlarida chiqmaydi. Oʻquvchilar va tarix saqlanadi."
          : "Guruh tugatilgan: tanlovlarda chiqmaydi. Qayta ochsangiz yana chiqadi."}
      </p>
      {(save.error ?? toggle.error) && (
        <p className="text-sm text-danger">{(save.error ?? toggle.error)?.message}</p>
      )}
    </section>
  );
}

function Members({ g }: { g: AdminGroupDetail }) {
  const remove = useMutation({
    mutationFn: (userId: string) => api.del(`/admin/groups/${g.id}/students/${userId}`),
    onSuccess: useRefresh(),
  });
  // T-216: obuna holati va naqd to'lov faqat to'lov huquqi borga (BR-B05, BR-B09)
  const paid = useGroupPaid(g.id, usePermissions().includes("PAYMENTS"));
  const unpaid = paid ? g.students.filter((s) => !paid.get(s.id)).length : 0;
  // T-301: katta guruhda ism yoki telefon bo'yicha; tartib raqami asl ro'yxatdagicha qoladi
  const [q, setQ] = useState("");
  const sort = useSort("group-members", memberSorts(paid), "msort");
  const shown = sort
    .apply(g.students.map((s, i) => ({ s, n: i + 1 })))
    .filter(({ s }) => matchesSearch([s.name, s.phone], q));
  return (
    <section className="card space-y-2" data-testid="members">
      <h2 className="font-bold">
        Oʻquvchilar ({g.students.length})
        {unpaid > 0 && <span className="ml-2 text-sm font-semibold text-danger">toʻlamagan: {unpaid}</span>}
      </h2>
      {g.students.length === 0 && <p className="text-sm text-hint">Hali oʻquvchi yoʻq</p>}
      {g.students.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {g.students.length > 5 && (
            <div className="min-w-[12rem] flex-1">
              <SearchBox value={q} onChange={setQ} placeholder="Ism yoki telefon" />
            </div>
          )}
          <SortMenu sort={sort} />
        </div>
      )}
      <ol className="divide-y divide-hint/10">
        {shown.map(({ s, n }) => (
          <li key={s.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
            <span className="w-6 text-hint">{n}</span>
            <StudentLink
              id={s.id}
              className="min-w-0 flex-1 break-words font-semibold text-link hover:underline"
            >
              {s.name}
            </StudentLink>
            <span className="text-xs text-hint">{s.phone ?? ""}</span>
            {paid && (
              <MemberPay id={s.id} name={s.name} paidUntil={paid.get(s.id) ?? null} price={g.priceUzs} />
            )}
            <button
              type="button"
              onClick={() => remove.mutate(s.id)}
              aria-label={`${s.name}ni guruhdan chiqarish`}
              className="flex h-9 w-9 items-center justify-center text-hint"
            >
              <X size={16} />
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function GroupPage() {
  const { id = "" } = useParams();
  const g = useGroup(id);
  return (
    <div className="space-y-4">
      <BackLink to="/groups" label="Guruhlar" />
      {g.isPending && <SkeletonList rows={3} />}
      {g.isError && <ErrorState message={g.error.message} onRetry={() => g.refetch()} />}
      {g.data && (
        <BackFrom label={g.data.name}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-xl font-extrabold">{g.data.name}</h1>
            {/* T-119: e'lonni faqat ustoz yuboradi (T-116) */}
            {loadSession()?.user.role === "TEACHER" && (
              <Link
                to={`/broadcast?group=${g.data.id}`}
                className="flex min-h-11 items-center gap-1 text-sm font-semibold text-link"
              >
                <Megaphone size={16} /> Guruhga eʼlon
              </Link>
            )}
          </div>
          <Settings key={`${g.data.name}${g.data.schedule}`} g={g.data} />
          <Attendance groupId={g.data.id} />
          <AttendanceMonthReport groupId={g.data.id} groupName={g.data.name} />
          <Members g={g.data} />
          {loadSession()?.user.role === "TEACHER" && <GroupPrice g={g.data} />}
          <AddStudents groupId={g.data.id} />
        </BackFrom>
      )}
    </div>
  );
}
