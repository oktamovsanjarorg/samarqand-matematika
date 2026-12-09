import type { MyStats } from "@samarqand/shared";
import { BookOpen, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AccessCard } from "../components/home/AccessCard";
import { Greeting } from "../components/home/Greeting";
import { MistakesCard } from "../components/home/MistakesCard";
import { ContinueCard, NextTest } from "../components/home/NextUp";
import { QuickActions } from "../components/home/QuickActions";
import { Recommendations } from "../components/home/Recommendations";
import { RecentResults } from "../components/home/RecentResults";
import { MockRow } from "../components/mock/MockRow";
import { ParentHome } from "../components/parent/ParentHome";
import { QuickRow } from "../components/quick/QuickRow";
import { WeeklyRow } from "../components/weekly/WeeklyRow";
import { useProfile, useStats } from "../lib/me";
import { useMockList } from "../lib/mock";
import { useQuickList } from "../lib/quick";
import { useWeeklyList } from "../lib/weekly";
import { useAuth } from "../store/auth";

/** Bo'lim sarlavhasi: hamma joyda bir xil (nom va "Barchasi") */
function Section(p: { title: string; to?: string; testId?: string; children: ReactNode }) {
  return (
    <section className="space-y-2" data-testid={p.testId}>
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[15px] font-extrabold">{p.title}</h2>
        {p.to && (
          <Link to={p.to} className="text-sm font-semibold text-link">
            Barchasi
          </Link>
        )}
      </div>
      {p.children}
    </section>
  );
}

/** Hali test topshirmagan o'quvchiga birinchi qadam */
function FirstStep() {
  return (
    <Link to="/lessons" className="tap card flex items-center gap-3" data-testid="first-step">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-success/10 text-success">
        <BookOpen size={22} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Birinchi mavzu testini ishlang</span>
        <span className="block text-sm text-hint">
          Darslar boʻlimida mavzuni tanlang. Natijalar shu yerda chiqadi.
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-hint" />
    </Link>
  );
}

/** Tez testlar: ochiq va topshirilmaganlar (asosiy kartadagisidan tashqari) */
function QuickBlock() {
  const list = useQuickList().data ?? [];
  // Birinchi ochiq test tepadagi kartada turibdi: bu yerda takrorlanmaydi
  const featured = list.find((t) => t.window === "open" && !t.attempt?.submitted);
  const rest = list.filter((t) => t !== featured && t.window !== "closed" && !t.attempt?.submitted);
  if (!list.length) return null;
  return (
    <Section title="Testlar" to="/quick" testId="quick-home">
      {rest.slice(0, 3).map((t) => (
        <QuickRow key={t.id} t={t} />
      ))}
      {!rest.length && <p className="px-1 text-sm text-hint">Boshqa ochiq test yoʻq.</p>}
    </Section>
  );
}

function WeeklyBlock() {
  const list = useWeeklyList().data;
  const current =
    list?.find((t) => t.status === "OPEN") ?? list?.find((t) => t.status === "UPCOMING") ?? list?.[0];
  if (!current) return null;
  return (
    <Section title="Haftalik test" to="/weekly" testId="weekly-home">
      <WeeklyRow t={current} now={new Date()} highlight />
    </Section>
  );
}

function MockBlock() {
  const list = useMockList().data;
  const current =
    list?.find((t) => t.status === "OPEN" && !t.my.submitted) ?? list?.find((t) => t.status === "UPCOMING");
  if (!list?.length) return null;
  return (
    <Section title="Mock imtihon" to="/mocks" testId="mock-home">
      {current && <MockRow t={current} now={new Date()} />}
    </Section>
  );
}

/** Tepadagi asosiy harakat: boshlangan mavzu testi, ochiq test yoki birinchi qadam */
function TopAction({ stats }: { stats?: MyStats }) {
  if (stats?.open) return <ContinueCard open={stats.open} />;
  return (
    <>
      <NextTest />
      {stats?.tests === 0 && <FirstStep />}
    </>
  );
}

/**
 * O'quvchi Asosiy sahifasi (T-344): tepada bitta asosiy harakat, keyin tezkor bo'limlar,
 * so'ng testlar va natijalar. Yutuqlar va faollik Profilda.
 */
function StudentHome() {
  const user = useAuth((s) => s.user);
  const profile = useProfile();
  const stats = useStats().data;
  const name = profile.data?.fullName?.split(" ")[0] ?? user?.firstName;
  return (
    <div className="space-y-5">
      <Greeting name={name} />
      {profile.data && <AccessCard access={profile.data.access} />}
      <TopAction stats={stats} />
      <QuickActions />
      <MistakesCard />
      <QuickBlock />
      <WeeklyBlock />
      <MockBlock />
      {stats && stats.recent.length > 0 && (
        <Section title="Oxirgi natijalar" to="/profile">
          <RecentResults items={stats.recent} />
        </Section>
      )}
      <Recommendations />
    </div>
  );
}

/** Ota-onaga o'z kabineti (T-069), qolganlarga o'quvchi Asosiy sahifasi */
export function HomePage() {
  const user = useAuth((s) => s.user);
  if (user?.role !== "PARENT") return <StudentHome />;
  return (
    <div className="space-y-4">
      <Greeting name={user.firstName} />
      <ParentHome />
    </div>
  );
}
