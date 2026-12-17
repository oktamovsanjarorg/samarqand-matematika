import type { CourseView, MyStats } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ListChecks, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState } from "../states";
import { api } from "../../lib/api";
import { useStats } from "../../lib/me";

type Topic = CourseView["topics"][number];
type Progress = MyStats["topics"][number];

const tone = (p: number) =>
  p >= 80 ? "bg-success/10 text-success" : p >= 60 ? "bg-brand/10 text-brand" : "bg-danger/10 text-danger";

/** T-067: mavzu testidagi eng yaxshi natija */
function Best({ p }: { p: Progress }) {
  if (p.bestPercent === null) return null;
  return (
    <span
      className={`rounded-lg px-2 py-0.5 text-sm font-bold tabular-nums ${tone(p.bestPercent)}`}
      data-testid="best"
    >
      {p.bestPercent}%
    </span>
  );
}

function LessonItem({ l, n }: { l: Topic["lessons"][number]; n: number }) {
  return (
    <li>
      <Link to={`/lessons/${l.id}`} className="tap flex min-h-12 items-center gap-3 rounded-xl px-1">
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${l.locked ? "bg-hint/10 text-hint" : "bg-brand/10 text-brand"}`}
        >
          {l.locked ? <Lock size={14} aria-label="Yopiq" /> : n}
        </span>
        <span className={`min-w-0 flex-1 text-[15px] ${l.locked ? "text-hint" : "font-semibold"}`}>
          {l.title}
        </span>
        {l.isFree && (
          <span className="rounded-lg bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
            Bepul
          </span>
        )}
        <ChevronRight size={18} className="shrink-0 text-hint" />
      </Link>
    </li>
  );
}

function TopicCard({ topic, progress }: { topic: Topic; progress?: Progress }) {
  return (
    <section className="card space-y-2 p-3" data-testid="topic">
      <div className="flex items-start gap-2 px-1">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-[17px] font-extrabold">{topic.title}</h3>
          <p className="text-xs text-hint">
            {topic.lessons.length} ta dars
            {topic.questionCount > 0 ? ` · test: ${topic.questionCount} ta savol` : ""}
          </p>
        </div>
        {progress && <Best p={progress} />}
      </div>
      <ul>
        {topic.lessons.map((l, i) => (
          <LessonItem key={l.id} l={l} n={i + 1} />
        ))}
      </ul>
      {topic.questionCount > 0 && (
        <Link
          to={`/topics/${topic.id}/test`}
          className="tap flex min-h-12 items-center gap-3 rounded-xl bg-brand px-3 font-semibold text-white"
        >
          <ListChecks size={18} className="shrink-0" />
          <span className="flex-1 text-[15px]">Mavzu testi</span>
          <span className="text-xs text-white/90">
            {progress ? `${progress.attempts} marta ishlangan` : `${topic.questionCount} ta savol`}
          </span>
          <ChevronRight size={18} />
        </Link>
      )}
    </section>
  );
}

/** Kurslar va mavzular: "Mashq" sahifasining "Darslar" qismi (R-03) */
export function LessonList() {
  const courses = useQuery({ queryKey: ["courses"], queryFn: () => api<CourseView[]>("/courses") });
  const progress = new Map(useStats().data?.topics.map((t) => [t.topicId, t]));

  return (
    <section className="space-y-4" aria-label="Darslar">
      <h2 className="px-1 text-block">Darslar</h2>
      {courses.isPending && (
        <div className="space-y-3" aria-busy="true">
          <div className="skeleton h-24" />
          <div className="skeleton h-24" />
        </div>
      )}
      {courses.isError && <ErrorState message={courses.error.message} onRetry={() => courses.refetch()} />}
      {courses.data?.length === 0 && (
        <EmptyState
          title="Hozircha darslar yoʻq"
          hint="Ustoz kurs joylagach, mavzular boʻyicha shu yerda chiqadi."
        />
      )}
      {courses.data?.map((c) => (
        <div key={c.id} className="space-y-2" data-testid="course">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-hint">{c.title}</h2>
          {c.description && <p className="text-sm text-hint">{c.description}</p>}
          {c.topics.map((t) => (
            <TopicCard key={t.id} topic={t} progress={progress.get(t.id)} />
          ))}
        </div>
      ))}
    </section>
  );
}
