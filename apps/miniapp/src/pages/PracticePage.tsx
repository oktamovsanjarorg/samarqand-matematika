import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { LessonList } from "../components/lesson/LessonList";
import { MockRow } from "../components/mock/MockRow";
import { QuickRow } from "../components/quick/QuickRow";
import { WeeklyRow } from "../components/weekly/WeeklyRow";
import { useMockList } from "../lib/mock";
import { useQuickList } from "../lib/quick";
import { useWeeklyList } from "../lib/weekly";

/** Bo'lim sarlavhasi: nom va "Barchasi" */
function Section(p: { title: string; to: string; testId: string; children: ReactNode }) {
  return (
    <section className="space-y-2" data-testid={p.testId}>
      <div className="flex items-center justify-between px-1">
        <h2 className="text-block">{p.title}</h2>
        <Link to={p.to} className="text-sm font-semibold text-link">
          Barchasi
        </Link>
      </div>
      {p.children}
    </section>
  );
}

/** Tez testlar: yopilmagan va topshirilmaganlari */
function QuickBlock() {
  const list = useQuickList().data ?? [];
  const open = list.filter((t) => t.window !== "closed" && !t.attempt?.submitted);
  if (!list.length) return null;
  return (
    <Section title="Testlar" to="/quick" testId="quick-home">
      {open.slice(0, 3).map((t) => (
        <QuickRow key={t.id} t={t} />
      ))}
      {!open.length && <p className="px-1 text-sm text-hint">Ochiq test yoʻq.</p>}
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
    <Section title="Sinov imtihoni" to="/mocks" testId="mock-home">
      {current && <MockRow t={current} now={new Date()} />}
    </Section>
  );
}

/** "Mashq" (R-03): testlar va darslar. Tab faqat nashr qilingan narsa bo'lsa chiqadi (AppLayout) */
export function PracticePage() {
  return (
    <div className="space-y-5">
      <h1 className="text-title">Mashq</h1>
      <QuickBlock />
      <WeeklyBlock />
      <MockBlock />
      <LessonList />
    </div>
  );
}
