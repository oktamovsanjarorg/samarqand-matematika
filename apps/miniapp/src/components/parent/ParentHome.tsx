import type { ChildOpenTest, ChildSummary, ChildView } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Lock, Target } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { useChildren } from "../../lib/parent";
import { formatStamp } from "../../lib/time";
import { EmptyState } from "../states";
import { ChildAttendance } from "./ChildAttendance";
import { ChildResults } from "./ChildResults";
import { ChildTiles, type ChildTab } from "./ChildTiles";

function Block({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-2 text-sm font-bold">
        {icon} {title}
      </p>
      {children}
    </div>
  );
}

const OPEN_STATUS: Record<ChildOpenTest["status"], { text: string; tone: string }> = {
  submitted: { text: "Topshirdi", tone: "text-success" },
  started: { text: "Boshlagan, hali topshirmagan", tone: "text-accent" },
  not_started: { text: "Hali boshlamagan", tone: "text-danger" },
};

/** Hozir ochiq testlar (T-138): muddatdan oldin eslatish uchun; ball oyna yopilgach (BR-W08) */
function OpenTests({ s }: { s: ChildSummary }) {
  if (s.open.length === 0) return null;
  return (
    <Block icon={<Clock size={16} className="text-accent" />} title="Hozir ochiq testlar">
      <ul className="divide-y divide-hint/10 text-sm">
        {s.open.map((t) => (
          <li key={t.id} className="space-y-0.5 py-1.5" data-testid="child-open-test">
            <p className="font-semibold">
              {t.kind === "mock" ? "Mock: " : "Haftalik: "}
              {t.title}
            </p>
            <p className="text-xs">
              <span className={`font-semibold ${OPEN_STATUS[t.status].tone}`}>
                {OPEN_STATUS[t.status].text}
              </span>
              <span className="text-hint"> · {formatStamp(t.closesAt)} gacha</span>
            </p>
          </li>
        ))}
      </ul>
    </Block>
  );
}

/** BR-A04: to'liq kirish holati va obuna muddati; yetishmayotgan qadam aniq yoziladi */
/** T-121: ota-ona chekni o'zi yuboradi (BR-B07) */
function PayLink({ studentId, renew }: { studentId: string; renew: boolean }) {
  return (
    <Link
      to={`/children/${studentId}/billing`}
      className="tap ml-6 flex min-h-11 w-fit items-center text-sm font-semibold text-link"
    >
      {renew ? "Obunani uzaytirish" : "Obunani toʻlash"}
    </Link>
  );
}

function Access({ a, studentId }: { a: ChildSummary["access"]; studentId: string }) {
  const missing = [
    !a.accepted && "ustoz qabul qilmagan",
    !a.parentApproved && "ota-ona tasdiqlanmagan",
    !a.paid && "toʻlov qilinmagan",
  ].filter(Boolean);
  if (a.full)
    return (
      <div data-testid="child-access">
        <p className="flex items-center gap-2 text-sm">
          <CheckCircle2 size={16} className="shrink-0 text-success" />
          {a.paidUntil
            ? `Obuna faol: ${formatStamp(a.paidUntil).split(",")[0]} gacha`
            : "Barcha darslar ochiq"}
        </p>
        {a.paidUntil && <PayLink studentId={studentId} renew />}
      </div>
    );
  return (
    <div className="space-y-1" data-testid="child-access">
      <p className="flex items-center gap-2 text-sm">
        <Lock size={16} className="shrink-0 text-danger" /> Pullik darslar yopiq: {missing.join(", ")}
      </p>
      {!a.paid && <PayLink studentId={studentId} renew={false} />}
    </div>
  );
}

function PendingCard({ c }: { c: ChildView }) {
  return (
    <section className="card space-y-1" data-testid="child-pending">
      <h2 className="text-lg font-extrabold">{c.name}</h2>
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
    <div className="flex gap-1 rounded-xl bg-hint/10 p-1" role="tablist" aria-label="Farzand boʻlimlari">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`min-h-10 flex-1 rounded-lg text-sm font-bold ${value === t.id ? "bg-section text-text shadow-sm" : "text-hint"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function Header({ c, s }: { c: ChildView; s?: ChildSummary }) {
  const initials = c.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-base font-extrabold text-white"
      >
        {initials}
      </span>
      <div className="min-w-0">
        <h2 className="truncate text-lg font-extrabold">{c.name}</h2>
        {s && (
          <p className="truncate text-sm text-hint">{s.group ? s.group.name : "Guruhga biriktirilmagan"}</p>
        )}
      </div>
    </div>
  );
}

function Overview({ s, studentId }: { s: ChildSummary; studentId: string }) {
  return (
    <div className="space-y-4">
      <Access a={s.access} studentId={studentId} />
      <OpenTests s={s} />
      {s.open.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-hint">
          <Target size={16} className="shrink-0" /> Hozir ochiq test yoʻq
        </p>
      )}
    </div>
  );
}

/**
 * Farzand kartasi (T-069, T-303): sarlavha, holat kataklari va bo'limlar. Bot xabaridagi "Batafsil"
 * ?child=<id>&tab=<bo'lim> bilan shu farzandning kerakli bo'limini ochadi
 */
function ChildCard({ c }: { c: ChildView }) {
  const [params] = useSearchParams();
  const mine = params.get("child") === c.studentId;
  const asked = TABS.find((t) => t.id === params.get("tab"))?.id;
  const [tab, setTab] = useState<ChildTab>(mine && asked ? asked : "umumiy");
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (mine) ref.current?.scrollIntoView({ block: "start" });
  }, [mine]);
  const q = useQuery({
    queryKey: ["child", c.studentId],
    queryFn: () => api<ChildSummary>(`/me/children/${c.studentId}`),
  });
  return (
    <section ref={ref} className="card space-y-4" data-testid="child">
      <Header c={c} s={q.data} />
      {q.isPending && <div className="skeleton h-24" aria-busy="true" />}
      {q.isError && <p className="text-sm text-danger">{q.error.message}</p>}
      {q.data && (
        <>
          <ChildTiles s={q.data} studentId={c.studentId} open={setTab} />
          <Tabs value={tab} onChange={setTab} />
          {tab === "umumiy" && <Overview s={q.data} studentId={c.studentId} />}
          {tab === "natijalar" && <ChildResults s={q.data} />}
          {tab === "davomat" && <ChildAttendance s={q.data} />}
        </>
      )}
    </section>
  );
}

/** Ota-ona kabineti (T-069, T-303): tasdiqlangan farzandlar holati va kutilayotganlar */
export function ParentHome() {
  const children = useChildren();
  if (children.isPending) return <div className="skeleton h-40" aria-busy="true" />;
  if (!children.data?.length)
    return (
      <EmptyState
        title="Farzand hali ulanmagan"
        hint="Farzandingiz botga /ota yuborib, havolani sizga joʻnatadi. Ustoz tasdiqlagach natijalar shu yerda chiqadi."
      />
    );
  return (
    <div className="space-y-4">
      {children.data.map((c) =>
        c.status === "APPROVED" ? (
          <ChildCard key={c.studentId} c={c} />
        ) : (
          <PendingCard key={c.studentId} c={c} />
        ),
      )}
    </div>
  );
}
