import type { CourseView, Mistake, MyStats } from "@samarqand/shared";
import { Block, cx, List, Panjara, Row, Tag, type PanjaraCell } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ListChecks, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState } from "../states";
import { api } from "../../lib/api";
import { useMistakes, useStats } from "../../lib/me";

type Topic = CourseView["topics"][number];
type Progress = MyStats["topics"][number];

/** Panjarada ko'pi bilan shuncha katak: ko'p savolli mavzu ulush bilan ko'rsatiladi */
const CELLS = 12;

/** Eng yaxshi natija ulushi: to'g'ri qismi to'la, qolgani xato; ishlanmagan bo'lsa kulrang */
function cells(count: number, percent: number | null): PanjaraCell[] {
  const n = Math.min(count, CELLS);
  if (percent === null) return Array<PanjaraCell>(n).fill("none");
  const right = Math.round((percent / 100) * n);
  return Array.from({ length: n }, (_, i) => (i < right ? "full" : "miss"));
}

/** T-067: mavzu testidagi eng yaxshi natija */
function Best({ p }: { p?: Progress }) {
  if (!p || p.bestPercent === null) return <span className="text-sub text-hint">Boshlanmagan</span>;
  return (
    <span
      className={cx("text-xl font-bold tabular-nums", p.bestPercent >= 60 ? "text-brand" : "text-danger")}
      data-testid="best"
    >
      {p.bestPercent}%
    </span>
  );
}

function LessonItem({ l, n }: { l: Topic["lessons"][number]; n: number }) {
  return (
    <Link to={`/lessons/${l.id}`} className="tap block border-t border-line">
      <List>
        <Row
          icon={
            l.locked ? (
              <Lock size={18} className="text-hint" aria-label="Yopiq" />
            ) : (
              <span className="text-sm font-bold">{n}</span>
            )
          }
          title={l.title}
          value={
            <span className="flex items-center gap-1.5">
              {l.isFree && <Tag tone="ok">Bepul</Tag>}
              <ChevronRight size={18} className="text-hint" aria-hidden />
            </span>
          }
        />
      </List>
    </Link>
  );
}

function TopicActions({ topic, progress, wrong }: { topic: Topic; progress?: Progress; wrong: boolean }) {
  const btn =
    "tap flex min-h-tap flex-1 items-center justify-center gap-2 rounded-ctl px-3 text-sm font-semibold";
  return (
    <div className="flex gap-2 px-4 py-3">
      {wrong && (
        <Link to={`/topics/${topic.id}/test?mistakes=1`} className={cx(btn, "bg-soft text-brand")}>
          Xatolarni ishlash
        </Link>
      )}
      <Link to={`/topics/${topic.id}/test`} className={cx(btn, "bg-brand text-white")}>
        <ListChecks size={18} className="shrink-0" aria-hidden />
        Mavzu testi
        {progress && <span className="font-normal">· {progress.attempts} marta ishlangan</span>}
      </Link>
    </div>
  );
}

function TopicCard({ topic, progress, wrong }: { topic: Topic; progress?: Progress; wrong: boolean }) {
  const count = topic.questionCount;
  return (
    <Block flush testId="topic">
      <div className="flex items-start gap-2 px-4 pt-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-block">{topic.title}</h3>
          <p className="text-sub text-hint">
            {topic.lessons.length} ta dars{count > 0 ? ` · ${count} ta savol` : ""}
          </p>
        </div>
        {count > 0 && <Best p={progress} />}
      </div>
      {count > 0 && (
        <div className="px-4 py-2">
          <Panjara
            cells={cells(count, progress?.bestPercent ?? null)}
            label={
              progress?.bestPercent != null ? `Eng yaxshi natija ${progress.bestPercent}%` : "Ishlanmagan"
            }
          />
        </div>
      )}
      {topic.lessons.map((l, i) => (
        <LessonItem key={l.id} l={l} n={i + 1} />
      ))}
      {count > 0 && <TopicActions topic={topic} progress={progress} wrong={wrong} />}
    </Block>
  );
}

/** Kurslar va mavzular: "Mashq → Mavzular" (R-09) */
export function LessonList() {
  const courses = useQuery({ queryKey: ["courses"], queryFn: () => api<CourseView[]>("/courses") });
  const progress = new Map(useStats().data?.topics.map((t) => [t.topicId, t]));
  const wrong = new Set((useMistakes().data ?? []).map((m: Mistake) => m.topicId));

  return (
    <section className="flex flex-col gap-2.5" aria-label="Darslar">
      {courses.isPending && <div className="skeleton mx-4 h-40" aria-busy="true" />}
      {courses.isError && <ErrorState message={courses.error.message} onRetry={() => courses.refetch()} />}
      {courses.data?.length === 0 && (
        <EmptyState
          title="Hozircha darslar yoʻq"
          hint="Ustoz kurs joylagach, mavzular boʻyicha shu yerda chiqadi."
        />
      )}
      {courses.data?.map((c) => (
        <div key={c.id} className="flex flex-col gap-2.5" data-testid="course">
          <h2 className="px-4 text-cap uppercase tracking-wide text-hint md:px-0">{c.title}</h2>
          {c.description && <p className="px-4 text-sub text-hint md:px-0">{c.description}</p>}
          {c.topics.map((t) => (
            <TopicCard key={t.id} topic={t} progress={progress.get(t.id)} wrong={wrong.has(t.id)} />
          ))}
        </div>
      ))}
    </section>
  );
}
