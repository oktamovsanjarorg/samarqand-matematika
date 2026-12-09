import type { MyStats } from "@samarqand/shared";
import { Bot, PlayCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { AccessCard } from "../components/home/AccessCard";
import { Hero } from "../components/home/Hero";
import { MistakesCard } from "../components/home/MistakesCard";
import { ParentHome } from "../components/parent/ParentHome";
import { ProgressSection } from "../components/home/progress/ProgressSection";
import { Recommendations } from "../components/home/Recommendations";
import { RecentResults } from "../components/home/RecentResults";
import { MockRow } from "../components/mock/MockRow";
import { QuickRow } from "../components/quick/QuickRow";
import { WeeklyRow } from "../components/weekly/WeeklyRow";
import { useProfile, useStats } from "../lib/me";
import { useMockList } from "../lib/mock";
import { useQuickList } from "../lib/quick";
import { useWeeklyList } from "../lib/weekly";
import { useAuth } from "../store/auth";

function ContinueCard({ open }: { open: NonNullable<MyStats["open"]> }) {
  return (
    <Link
      to={`/topics/${open.topicId}/test${open.mistakes ? "?mistakes=1" : ""}`}
      className="tap card flex items-center gap-3 border-2 border-brand/30"
      data-testid="continue"
    >
      <PlayCircle size={28} className="shrink-0 text-brand" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {open.mistakes ? "Xatolar ustida ishlashni davom ettiring" : "Testni davom ettiring"}
        </p>
        <p className="truncate text-sm text-hint">
          {open.topicTitle} · {open.answered}/{open.total} javob
        </p>
      </div>
    </Link>
  );
}

function StatsBlock({ stats }: { stats: MyStats }) {
  return (
    <>
      {stats.open && <ContinueCard open={stats.open} />}
      {stats.recent.length > 0 && <RecentResults items={stats.recent} />}
      {!stats.open && stats.tests === 0 && <FirstStep />}
    </>
  );
}

function FirstStep() {
  return (
    <Link to="/lessons" className="tap card block text-center" data-testid="first-step">
      <p className="font-bold">Birinchi mavzu testini ishlang</p>
      <p className="mt-1 text-sm text-hint">
        Darslar boʻlimida mavzuni tanlang. Natijalar shu yerda chiqadi.
      </p>
    </Link>
  );
}

/** Joriy haftalik test (ochiq bo'lsa birinchi) va barcha testlarga havola */
function WeeklyBlock() {
  const list = useWeeklyList();
  const now = new Date();
  const current = list.data?.find((t) => t.status === "OPEN") ?? list.data?.[0];
  if (!current) return null;
  return (
    <section className="space-y-2" data-testid="weekly-home">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Haftalik test</h2>
        <Link to="/weekly" className="text-sm font-semibold text-link">
          Barchasi
        </Link>
      </div>
      <WeeklyRow t={current} now={now} highlight />
    </section>
  );
}

/** Tez testlar: ochiq va topshirilmaganlar tepada (8-bosqich) */
function QuickBlock() {
  const list = useQuickList();
  const todo = (list.data ?? []).filter((t) => t.window !== "closed" && !t.attempt?.submitted).slice(0, 3);
  if (!list.data?.length) return null;
  return (
    <section className="space-y-2" data-testid="quick-home">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Testlar</h2>
        <Link to="/quick" className="text-sm font-semibold text-link">
          Barchasi
        </Link>
      </div>
      {todo.map((t) => (
        <QuickRow key={t.id} t={t} />
      ))}
    </section>
  );
}

/** Ochiq yoki yaqin mock (bo'lsa) va barcha mocklarga havola */
function MockBlock() {
  const list = useMockList();
  const current =
    list.data?.find((t) => t.status === "OPEN" && !t.my.submitted) ??
    list.data?.find((t) => t.status === "UPCOMING");
  if (!list.data?.length) return null;
  return (
    <section className="space-y-2" data-testid="mock-home">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Mock imtihon</h2>
        <Link to="/mocks" className="text-sm font-semibold text-link">
          Barchasi
        </Link>
      </div>
      {current && <MockRow t={current} now={new Date()} />}
    </section>
  );
}

/** Erkin savol uchun yordamchi (o'quvchiga) */
function TutorCard() {
  return (
    <Link to="/tutor" className="tap card flex items-center gap-3" data-testid="tutor-home">
      <Bot size={28} className="shrink-0 text-brand" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">AI yordamchi</p>
        <p className="text-sm text-hint">Mavzu boʻyicha savol ber: javobni emas, yoʻlni koʻrsatadi</p>
      </div>
    </Link>
  );
}

function StudentHome() {
  const user = useAuth((s) => s.user);
  const profile = useProfile();
  const stats = useStats();
  const weekly = useWeeklyList();
  const name = profile.data?.fullName?.split(" ")[0] ?? user?.firstName;

  return (
    <div className="space-y-4">
      <Hero name={name} stats={stats.data} weekly={weekly.data} />
      {profile.data && <AccessCard access={profile.data.access} />}
      <QuickBlock />
      <WeeklyBlock />
      <MockBlock />
      {stats.fetchStatus === "fetching" && !stats.data && <div className="skeleton h-24" aria-busy="true" />}
      {stats.data && <StatsBlock stats={stats.data} />}
      <ProgressSection />
      <MistakesCard />
      <Recommendations />
      {user?.role === "STUDENT" && <TutorCard />}
    </div>
  );
}

/** Ota-onaga o'z kabineti (T-069), qolganlarga o'quvchi Asosiy sahifasi */
export function HomePage() {
  const user = useAuth((s) => s.user);
  if (user?.role !== "PARENT") return <StudentHome />;
  return (
    <div className="space-y-4">
      <Hero name={user.firstName} />
      <ParentHome />
    </div>
  );
}
