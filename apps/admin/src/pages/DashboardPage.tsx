import { EXPIRING_DAYS, type AdminDashboard } from "@samarqand/shared";
import {
  CheckCircle2,
  ChevronRight,
  CalendarClock,
  CreditCard,
  FileSpreadsheet,
  Image,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { AdviceList } from "../components/dashboard/AdviceList";
import { AttentionList } from "../components/dashboard/AttentionList";
import { BackupAlert } from "../components/dashboard/BackupAlert";
import { InviteCard } from "../components/dashboard/InviteCard";
import { TodayHeader } from "../components/dashboard/TodayHeader";
import { TodayLessons } from "../components/dashboard/TodayLessons";
import { PaymentTiles } from "../components/dashboard/PaymentTiles";
import { StatCard } from "../components/stats/StatCard";
import { ErrorState, SkeletonList } from "../components/ui";
import { useDashboard } from "../lib/dashboard";
import { usePermissions } from "../lib/permissions";
import { canOpen } from "../components/layout/nav";
import { loadSession } from "../lib/session";

interface Todo {
  to: string;
  count: number;
  title: string;
  hint: string;
  Icon: LucideIcon;
}

const todos = (d: AdminDashboard): Todo[] =>
  [
    {
      to: "/students?filter=new",
      count: d.todo.newStudents,
      title: "Yangi oʻquvchilar",
      hint: "Guruhga qoʻshing yoki guruhsiz qabul qiling",
      Icon: UserPlus,
    },
    {
      to: "/payments?view=cheklar",
      count: d.todo.pendingPayments,
      title: "Toʻlov cheklari",
      hint: "Chekni tekshirib tasdiqlang yoki rad eting",
      Icon: CreditCard,
    },
    {
      to: "/parents",
      count: d.todo.pendingParents,
      title: "Ota-ona soʻrovlari",
      hint: "Raqam va shubha belgilarini koʻrib tasdiqlang",
      Icon: Users,
    },
    ...d.todo.review.map((r) => ({
      to: `/weekly/${r.testId}/review`,
      count: r.count,
      title: `Yechimlar: ${r.title}`,
      hint: "Yozma yechim rasmlari bahoni kutyapti",
      Icon: Image,
    })),
    {
      // T-127: eslatish uchun: obunasi bir hafta ichida tugaydi va hali uzaytirilmagan
      to: "/students?filter=expiring",
      count: d.stats.expiringSoon,
      title: "Obunasi tugayotganlar",
      hint: `${EXPIRING_DAYS} kun ichida tugaydi: eslatib qoʻying`,
      Icon: CalendarClock,
    },
    {
      to: "/offline",
      count: d.todo.unmatchedOffline,
      title: "Moslanmagan offline natijalar",
      hint: "Qatorni oʻquvchiga biriktiring",
      Icon: FileSpreadsheet,
    },
  ].filter((t) => t.count > 0);

function TodoCard({ t }: { t: Todo }) {
  return (
    <li>
      <Link to={t.to} className="tap card flex items-center gap-3" data-testid="todo">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <t.Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{t.title}</p>
          <p className="text-sm text-hint">{t.hint}</p>
        </div>
        <span className="rounded-full bg-danger px-2.5 py-0.5 text-sm font-bold text-white tabular-nums">
          {t.count}
        </span>
        <ChevronRight size={18} className="text-hint" />
      </Link>
    </li>
  );
}

/** Bugungi davomat (T-217): "Davomat" bo'limiga havola, belgilanmagan guruh birinchi ochiladi */
function AttendanceStat({ stats, canMark }: { stats: AdminDashboard["stats"]; canMark: boolean }) {
  if (!stats.groups) return <StatCard value="–" label="Guruh hali yoʻq" />;
  const left = stats.groups - stats.groupsMarkedToday;
  const text = left > 0 ? "Davomat qilish" : "Davomatni koʻrish";
  return (
    <StatCard
      value={`${stats.groupsMarkedToday}/${stats.groups}`}
      label="Bugun davomat qilingan guruhlar"
      link={canMark ? { to: "/attendance", text } : undefined}
    />
  );
}

/** Muvaffaqiyat o'lchovlari (T-105): haftalik testda qatnashish va ota-onalar ulanganligi */
function Metrics({ s }: { s: AdminDashboard["stats"] }) {
  const teacher = loadSession()?.user.role === "TEACHER";
  return (
    <>
      {s.lastWeekly ? (
        <StatCard
          value={`${s.lastWeekly.submitted}/${s.lastWeekly.eligible}`}
          label={`«${s.lastWeekly.title}» ni topshirgan (toʻliq kirishlilardan)`}
        />
      ) : (
        <StatCard value="–" label="Yopilgan haftalik test hali yoʻq" />
      )}
      <StatCard
        value={`${s.parentsLinked}/${s.students}`}
        label="Ota-onasi ulangan oʻquvchilar"
        // T-137: eslatma e'loni faqat ustozga (yordamchida e'lon sahifasi yo'q)
        link={
          teacher && s.parentsLinked < s.students
            ? { to: "/broadcast?audience=unlinked", text: "Ulanmaganlarga eslatma" }
            : undefined
        }
      />
      {/* T-133: kuchsiz mavzuni qayta ishlaganda o'sish (00-vision) */}
      <StatCard
        value={s.retries.count ? `${Math.round((s.retries.improved / s.retries.count) * 100)}%` : "–"}
        label={
          s.retries.count
            ? `Mavzu testini qayta ishlaganda natija oshgan (30 kun, ${s.retries.count} ta urinish)`
            : "30 kunda mavzu testi qayta ishlanmagan"
        }
      />
    </>
  );
}

/** Ustozni kutayotgan ishlar va qisqa holat (T-061) */
export function DashboardPage() {
  const d = useDashboard();
  const perms = usePermissions();
  // T-199: yordamchiga yopiq bo'limdagi ishlar ko'rsatilmaydi
  const list = d.data ? todos(d.data).filter((t) => canOpen(t.to, perms)) : [];
  return (
    <div className="space-y-6">
      <TodayHeader perms={perms} teacher={loadSession()?.user.role === "TEACHER"} />
      {d.isPending && <SkeletonList rows={3} />}
      {d.isError && <ErrorState message={d.error.message} onRetry={() => d.refetch()} />}
      {d.data && (
        <>
          <BackupAlert since={d.data.todo.backupStaleSince} />
          <section className="space-y-2" aria-label="Kutayotgan ishlar">
            <h2 className="font-bold">Kutayotgan ishlar</h2>
            {list.length === 0 ? (
              <div className="card flex items-center gap-3" data-testid="todo-empty">
                <CheckCircle2 size={22} className="text-success" />
                <p className="font-semibold">Hammasi joyida: hozircha kutayotgan ish yoʻq</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {list.map((t) => (
                  <TodoCard key={t.to} t={t} />
                ))}
              </ul>
            )}
          </section>
          <TodayLessons lessons={d.data.lessonsToday} canMark={canOpen("/attendance", perms)} />
          <AdviceList />
          {canOpen("/students", perms) && <AttentionList />}
          <section className="space-y-2" aria-label="Holat">
            <h2 className="font-bold">Holat</h2>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
              <StatCard value={d.data.stats.students} label="Oʻquvchilar" />
              <StatCard value={d.data.stats.activeToday} label="Bugun kirgan" />
              <StatCard value={d.data.stats.activeWeek} label="7 kunda faol" />
              <AttendanceStat stats={d.data.stats} canMark={canOpen("/attendance", perms)} />
              <Metrics s={d.data.stats} />
            </div>
          </section>
          {loadSession()?.user.role === "TEACHER" && <PaymentTiles />}
          <InviteCard />
        </>
      )}
    </div>
  );
}
