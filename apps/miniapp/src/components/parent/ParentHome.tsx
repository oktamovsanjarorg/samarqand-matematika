import type { ChildView } from "@samarqand/shared";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useChildren } from "../../lib/parent";
import { useAuth } from "../../store/auth";
import { EmptyState, ErrorState } from "../states";
import { Child, CHILD_TABS, type ChildTab } from "./Child";
import { Loading, ParentScreen } from "./ParentScreen";
import { PendingNote, PendingScreen } from "./Pending";
import { PreviewSearch } from "./PreviewSearch";

const NotLinked = () => (
  <div className="px-4 pt-4">
    <EmptyState
      title="Farzand ulanmagan"
      hint="Farzandingiz botga /ota yozib, sizga havola yuborsin. Oʻsha havolani oching."
    />
  </div>
);

/**
 * Ota-ona kabineti (T-069, T-303, T-350). Farzand va bo'lim manzilda turadi: bot xabaridagi "Batafsil"
 * ?child=<id>&tab=<bo'lim> bilan shu farzandning kerakli bo'limini ochadi
 */
export function ParentHome() {
  const [, setParams] = useSearchParams();
  const pick = useAuth((s) => !!s.user?.staffView?.pick);
  // T-378: xodimga "Farzand ulanmagan" hech qachon chiqmaydi: u farzand ulamaydi, o'quvchini tanlaydi
  const staff = useAuth((s) => !!s.user?.staffView);
  return (
    <ParentScreen>
      {pick && (
        <div className="px-4 pt-4">
          <PreviewSearch onPicked={(child) => setParams({ child }, { replace: true })} />
        </div>
      )}
      <Children empty={staff ? null : <NotLinked />} />
    </ParentScreen>
  );
}

function Approved({ list, pending }: { list: ChildView[]; pending: ChildView[] }) {
  const [params, setParams] = useSearchParams();
  const current = list.find((c) => c.studentId === params.get("child")) ?? list[0];
  if (!current) return null;
  const tab = CHILD_TABS.find((t) => t.value === params.get("tab"))?.value ?? "umumiy";
  const go = (child: string, next: ChildTab) => setParams({ child, tab: next }, { replace: true });
  return (
    <>
      <Child
        key={current.studentId}
        child={current}
        others={list.filter((c) => c !== current)}
        tab={tab}
        onTab={(t) => go(current.studentId, t)}
        onPick={(id) => go(id, tab)}
      />
      {pending.map((c) => (
        <PendingNote key={c.studentId} child={c} />
      ))}
    </>
  );
}

function Children({ empty }: { empty: ReactNode }) {
  const children = useChildren();
  if (children.isPending) return <Loading />;
  if (children.isError && !children.data)
    return <ErrorState message={children.error.message} onRetry={() => void children.refetch()} />;
  if (!children.data.length) return empty;
  const approved = children.data.filter((c) => c.status === "APPROVED");
  const pending = children.data.filter((c) => c.status !== "APPROVED");
  if (!approved.length) return <PendingScreen rows={pending} />;
  return <Approved list={approved} pending={pending} />;
}
