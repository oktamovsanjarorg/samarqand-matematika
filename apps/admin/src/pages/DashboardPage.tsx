import type { AdminDashboard } from "@samarqand/shared";
import { AdviceList } from "../components/dashboard/AdviceList";
import { AttentionList } from "../components/dashboard/AttentionList";
import { BackupAlert } from "../components/dashboard/BackupAlert";
import { InviteCard } from "../components/dashboard/InviteCard";
import { TodayHeader } from "../components/dashboard/TodayHeader";
import { TodayLessons } from "../components/dashboard/TodayLessons";
import { TodoList } from "../components/dashboard/TodoList";
import { PaymentTiles } from "../components/dashboard/PaymentTiles";
import { StatCard } from "../components/stats/StatCard";
import { ErrorState, SkeletonList } from "../components/ui";
import { useDashboard } from "../lib/dashboard";
import { usePermissions } from "../lib/permissions";
import { canOpen } from "../components/layout/nav";
import { loadSession } from "../lib/session";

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
  return (
    <div className="space-y-6">
      <TodayHeader perms={perms} teacher={loadSession()?.user.role === "TEACHER"} />
      {d.isPending && <SkeletonList rows={3} />}
      {d.isError && <ErrorState message={d.error.message} onRetry={() => d.refetch()} />}
      {d.data && (
        <>
          <BackupAlert since={d.data.todo.backupStaleSince} />
          <TodoList d={d.data} />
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
