import { Count } from "@samarqand/ui";
import { useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Search, UserPlus, Wallet } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AdviceList, adviceQuery } from "../components/dashboard/AdviceList";
import { BackupAlert } from "../components/dashboard/BackupAlert";
import { InviteCard, inviteQuery } from "../components/dashboard/InviteCard";
import { canOpen } from "../components/layout/nav";
import { paymentStatsQuery } from "../components/stats/PaymentSection";
import { AttentionBlock, attentionQuery } from "../components/today/AttentionBlock";
import { todayLabel } from "../components/today/date";
import { tashkentToday } from "../lib/groups";
import { LessonsBlock } from "../components/today/LessonsBlock";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { ActivityBlock, IncomeBlock } from "../components/today/SummaryBlocks";
import { TodayHero } from "../components/today/TodayHero";
import { TodoBlock } from "../components/today/TodoBlock";
import { ErrorState, SkeletonList } from "../components/ui";
import { useDashboard } from "../lib/dashboard";
import { usePermissions } from "../lib/permissions";
import { loadSession } from "../lib/session";

function IconLink(p: { to: string; label: string; icon: ReactNode; badge?: number }) {
  return (
    <Link
      to={p.to}
      aria-label={p.label}
      title={p.label}
      className="tap relative grid h-11 w-11 place-items-center text-brand lg:hidden"
    >
      {p.icon}
      {!!p.badge && (
        <span aria-hidden="true" className="absolute right-0.5 top-1">
          <Count n={p.badge} />
        </span>
      )}
    </Link>
  );
}

function DeskAction(p: { to: string; label: string; icon: ReactNode; primary?: boolean }) {
  const tone = p.primary ? "bg-brand text-white" : "bg-section text-brand";
  return (
    <Link
      to={p.to}
      className={`tap ml-2 hidden min-h-10 items-center gap-2 rounded-ctl px-3.5 text-sm font-semibold lg:inline-flex ${tone}`}
    >
      {p.icon}
      {p.label}
    </Link>
  );
}

/** Sarlavha: telefonda qidiruv va xabarlar belgisi, kompyuterda ikki tezkor amal (panel-01, panel-02) */
function Head({ messages }: { messages: number }) {
  const perms = usePermissions();
  const students = canOpen("/students", perms);
  return (
    <PageHead title="Bugun" sub={todayLabel()} subTestId="today-date">
      {students && <IconLink to="/students" label="Oʻquvchini qidirish" icon={<Search size={22} />} />}
      {students && (
        <IconLink to="/messages" label="Xabarlar" icon={<MessageCircle size={22} />} badge={messages} />
      )}
      {students && (
        <DeskAction to="/students?add=1" label="Oʻquvchi qoʻshish" icon={<UserPlus size={16} />} />
      )}
      {canOpen("/payments", perms) && (
        <DeskAction to="/payments" label="Toʻlov kiritish" icon={<Wallet size={16} />} primary />
      )}
    </PageHead>
  );
}

/**
 * t1218: o'ng ustun bloklari (e'tibor, tushum, maslahat, taklif) dashboard javobidan keyin chiziladi. Ularning
 * so'rovlari shu yerda dashboard bilan birga boshlanadi: ikkinchi navbat (yana bir aylanish) kutilmaydi.
 */
function usePrefetchColumn(students: boolean, teacher: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    void qc.prefetchQuery(adviceQuery);
    void qc.prefetchQuery(inviteQuery);
    if (students) void qc.prefetchQuery(attentionQuery);
    if (teacher) void qc.prefetchQuery(paymentStatsQuery(tashkentToday().slice(0, 7)));
  }, [qc, students, teacher]);
}

/**
 * Bugun (R-06, panel-01, panel-02): hozirgi dars, kutayotgan ishlar, bugungi darslar, e'tibor kerak o'quvchilar.
 * Kompyuterda ikki ustun: o'ngda e'tibor, tushum va faollik
 */
export function DashboardPage() {
  const d = useDashboard();
  const perms = usePermissions();
  const teacher = loadSession()?.user.role === "TEACHER";
  const canMark = canOpen("/attendance", perms);
  usePrefetchColumn(canOpen("/students", perms), teacher);
  return (
    <Bleed>
      <Head messages={d.data?.todo.messages ?? 0} />
      {(d.isPending || d.isError) && (
        <div className="px-4 md:px-0">
          {d.isPending && <SkeletonList rows={3} />}
          {d.isError && <ErrorState message={d.error.message} onRetry={() => d.refetch()} />}
        </div>
      )}
      {d.data && (
        <>
          <BackupAlert since={d.data.todo.backupStaleSince} />
          <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-3.5">
            <div className="flex flex-col gap-2.5 lg:gap-3.5">
              <TodayHero lessons={d.data.lessonsToday} canMark={canMark} />
              <TodoBlock d={d.data} />
              <LessonsBlock lessons={d.data.lessonsToday} canMark={canMark} />
            </div>
            <div className="flex flex-col gap-2.5 lg:gap-3.5">
              {canOpen("/students", perms) && <AttentionBlock />}
              {teacher && <IncomeBlock />}
              <ActivityBlock s={d.data.stats} teacher={teacher} />
              <AdviceList />
              <InviteCard />
            </div>
          </div>
        </>
      )}
    </Bleed>
  );
}
