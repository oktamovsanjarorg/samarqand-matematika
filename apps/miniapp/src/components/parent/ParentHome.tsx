import type { ChildSummary, ChildView } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { useChildren } from "../../lib/parent";
import { adminHomeUrl } from "../../lib/staff";
import { endView } from "../../lib/view";
import { useAuth } from "../../store/auth";
import { EmptyState, ErrorState } from "../states";
import { ChildAttendance } from "./ChildAttendance";
import { ChildGrowth } from "./ChildGrowth";
import { ChildNotices } from "./ChildNotices";
import { ChildResults } from "./ChildResults";
import { ChildTiles, type ChildTab } from "./ChildTiles";

function PendingCard({ c }: { c: ChildView }) {
  return (
    <section className="card space-y-1" data-testid="child-pending">
      <h2 className="font-extrabold">{c.name}</h2>
      <p className="flex items-center gap-2 text-sm text-hint">
        <Clock size={16} className="shrink-0" /> Ulanish soʻrovi ustoz tasdigʻini kutmoqda. Tasdiqlangach
        natijalar shu yerda chiqadi.
      </p>
    </section>
  );
}

const TABS: { id: ChildTab; label: string }[] = [
  { id: "umumiy", label: "Umumiy" },
  { id: "natijalar", label: "Natijalar" },
  { id: "davomat", label: "Davomat" },
];

function Tabs({ value, onChange }: { value: ChildTab; onChange: (t: ChildTab) => void }) {
  return (
    <div
      className="flex gap-1 rounded-xl border border-hint/15 bg-section p-1"
      role="tablist"
      aria-label="Farzand boʻlimlari"
    >
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`min-h-11 flex-1 rounded-lg text-sm font-bold ${value === t.id ? "bg-brand-soft text-brand" : "text-hint"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Bir nechta farzand: bittasi ochiq turadi, qolganlari bir bosishda (T-350) */
function Switcher(p: { list: ChildView[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto p-0.5" role="group" aria-label="Farzandlar">
      {p.list.map((c) => {
        const on = c.studentId === p.value;
        return (
          <button
            key={c.studentId}
            type="button"
            aria-pressed={on}
            onClick={() => p.onChange(c.studentId)}
            className={`tap min-h-11 shrink-0 rounded-xl border px-4 text-sm font-bold ${
              on ? "border-brand bg-brand text-white" : "border-hint/25 bg-section"
            }`}
          >
            {c.name}
          </button>
        );
      })}
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="skeleton h-14" />
      <div className="skeleton h-20" />
      <div className="skeleton h-64" />
    </div>
  );
}

/** Farzand sahifasi (T-069, T-303, T-350): nima qilish kerak, holati, bo'limlar */
function Child(p: { c: ChildView; tab: ChildTab; setTab: (t: ChildTab) => void }) {
  const id = p.c.studentId;
  const q = useQuery({
    queryKey: ["child", id],
    queryFn: () => api<ChildSummary>(`/me/children/${id}`),
  });
  return (
    <section className="space-y-4" data-testid="child">
      <div className="px-1">
        <h2 className="break-words text-2xl font-extrabold leading-tight">{p.c.name}</h2>
        {q.data && (
          <p className="flex flex-wrap gap-x-4 text-sm text-hint">
            <span>{q.data.group ? q.data.group.name : "Guruhga biriktirilmagan"}</span>
            {q.data.group?.schedule && <span>{q.data.group.schedule}</span>}
          </p>
        )}
      </div>
      {q.isPending && <Loading />}
      {q.isError && !q.data && <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />}
      {q.data && (
        <>
          <ChildNotices s={q.data} studentId={id} />
          <ChildTiles s={q.data} open={p.setTab} />
          <Tabs value={p.tab} onChange={p.setTab} />
          {p.tab === "umumiy" && <ChildGrowth studentId={id} />}
          {p.tab === "natijalar" && <ChildResults s={q.data} />}
          {p.tab === "davomat" && <ChildAttendance studentId={id} />}
        </>
      )}
    </section>
  );
}

/** T-372: xodimning farzandi yo'q: kabinet aniq bir o'quvchiga tegishli, shuning uchun avval o'quvchi tanlanadi */
function PickStudent() {
  return (
    <div className="space-y-3">
      <EmptyState
        title="Oʻquvchi tanlanmagan"
        hint="Ota-ona sahifasi aniq bir oʻquvchiga tegishli. Oʻquvchi kartasini oching, «Ota-ona» boʻlimida «Ota-ona koʻradigan sahifani ochish»ni bosing."
      />
      <button
        type="button"
        className="tap h-12 w-full rounded-xl bg-brand font-bold text-white"
        onClick={() => {
          endView();
          window.location.assign(`${adminHomeUrl()}students`);
        }}
      >
        Oʻquvchilar roʻyxati
      </button>
    </div>
  );
}

const NotLinked = () => (
  <EmptyState
    title="Farzand ulanmagan"
    hint="Farzandingiz botga /ota yozib, sizga havola yuborsin. Oʻsha havolani oching."
  />
);

/**
 * Ota-ona kabineti (T-069, T-303, T-350). Farzand va bo'lim manzilda turadi: bot xabaridagi "Batafsil"
 * ?child=<id>&tab=<bo'lim> bilan shu farzandning kerakli bo'limini ochadi
 */
export function ParentHome() {
  const children = useChildren();
  const [params, setParams] = useSearchParams();
  const staff = useAuth((s) => !!s.user?.staffView);
  if (children.isPending) return <Loading />;
  if (children.isError && !children.data)
    return <ErrorState message={children.error.message} onRetry={() => void children.refetch()} />;
  if (!children.data.length) return staff ? <PickStudent /> : <NotLinked />;
  const approved = children.data.filter((c) => c.status === "APPROVED");
  const current = approved.find((c) => c.studentId === params.get("child")) ?? approved[0];
  const tab = TABS.find((t) => t.id === params.get("tab"))?.id ?? "umumiy";
  const go = (child: string, next: ChildTab) => setParams({ child, tab: next }, { replace: true });
  return (
    <div className="space-y-5">
      {current && approved.length > 1 && (
        <Switcher list={approved} value={current.studentId} onChange={(id) => go(id, tab)} />
      )}
      {current && (
        <Child key={current.studentId} c={current} tab={tab} setTab={(t) => go(current.studentId, t)} />
      )}
      {children.data
        .filter((c) => c.status !== "APPROVED")
        .map((c) => (
          <PendingCard key={c.studentId} c={c} />
        ))}
    </div>
  );
}
