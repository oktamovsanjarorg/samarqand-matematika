import type { AdminLessonRow, AdminTopicRow } from "@samarqand/shared";
import { FileText, Film, ListChecks, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { moved, reorder, useTreeMutation } from "../lib/content";
import { InlineForm } from "./InlineForm";
import { RowActions } from "./RowActions";
import { Badge } from "./ui";

type Move = (ids: string[], i: number, dir: -1 | 1) => (() => void) | undefined;

/** T-330: holat belgilari (ona tili loyihasidagidek): video, bepul, nashr yoki qoralama */
function LessonBadges({ lesson }: { lesson: AdminLessonRow }) {
  return (
    <span className="flex w-full flex-wrap items-center gap-1 pl-6 sm:w-auto sm:pl-0">
      {lesson.videoUrl && <Badge tone="brand">Video</Badge>}
      {lesson.isFree && <Badge tone="success">Bepul</Badge>}
      {lesson.isPublished ? <Badge tone="success">Nashr</Badge> : <Badge>Qoralama</Badge>}
    </span>
  );
}

function LessonRow(p: {
  lesson: AdminLessonRow;
  ids: string[];
  index: number;
  move: Move;
  onDelete: () => void;
}) {
  const l = p.lesson;
  const Icon = l.videoUrl ? Film : FileText;
  return (
    <li className="flex items-center gap-2 rounded-lg bg-surface px-2" data-testid="lesson-row">
      <Link
        to={`/content/lessons/${l.id}`}
        className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-1.5 text-sm"
      >
        <Icon size={16} className="shrink-0 text-brand" />
        <span className="line-clamp-2 min-w-0 flex-1 break-words font-semibold">{l.title}</span>
        <LessonBadges lesson={l} />
      </Link>
      <RowActions
        name={l.title}
        onUp={p.move(p.ids, p.index, -1)}
        onDown={p.move(p.ids, p.index, 1)}
        onDelete={p.onDelete}
      />
    </li>
  );
}

function useTopicActions(topicId: string) {
  const navigate = useNavigate();
  return {
    rename: useTreeMutation((title: string) => api.patch(`/admin/topics/${topicId}`, { title })),
    remove: useTreeMutation(() => api.del(`/admin/topics/${topicId}`)),
    order: useTreeMutation(reorder),
    removeLesson: useTreeMutation((id: string) => api.del(`/admin/lessons/${id}`)),
    addLesson: useTreeMutation((title: string) =>
      api
        .post<{ id: string }>(`/admin/topics/${topicId}/lessons`, { title })
        .then((l) => navigate(`/content/lessons/${l.id}`)),
    ),
  };
}

/** T-330: mavzu testi darslar qatorida alohida qator bo'lib turadi, savol qo'shish bir bosishda */
function TopicTestRow({ topicId, count }: { topicId: string; count: number }) {
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-lg bg-surface px-2">
      <Link
        to={`/content/topics/${topicId}/questions`}
        aria-label={`Mavzu testi: ${count} ta savol`}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm font-semibold"
      >
        <ListChecks size={16} className="shrink-0 text-accent" />
        <span className="flex-1">Mavzu testi</span>
        <Badge tone="accent">{count} ta savol</Badge>
      </Link>
      <Link
        to={`/content/topics/${topicId}/questions/new`}
        aria-label="Mavzu testiga savol qoʻshish"
        className="tap flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-link"
      >
        <Plus size={14} /> Savol
      </Link>
    </li>
  );
}

const TopicNumber = ({ n }: { n: number }) => (
  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-hint/15 text-xs font-bold text-hint">
    {n}
  </span>
);

/** Mavzu: darslar ro'yxati, dars qo'shish, tartiblash */
export function TopicBlock(p: { topic: AdminTopicRow; siblings: string[]; index: number }) {
  const { topic } = p;
  const [renaming, setRenaming] = useState(false);
  const a = useTopicActions(topic.id);
  const move =
    (kind: "topic" | "lesson"): Move =>
    (ids, i, dir) => {
      const next = moved(ids, i, dir);
      return next ? () => a.order.mutate({ kind, ids: next }) : undefined;
    };
  const lessonIds = topic.lessons.map((l) => l.id);
  const error =
    a.rename.error ?? a.remove.error ?? a.order.error ?? a.addLesson.error ?? a.removeLesson.error;

  return (
    <section className="space-y-2 rounded-xl border border-hint/15 p-3" data-testid="topic">
      {renaming ? (
        <InlineForm
          label="Saqlash"
          placeholder="Mavzu nomi"
          initial={topic.title}
          busy={a.rename.isPending}
          onSubmit={(t) => a.rename.mutate(t, { onSuccess: () => setRenaming(false) })}
          onCancel={() => setRenaming(false)}
        />
      ) : (
        <div className="flex items-center gap-x-2">
          <TopicNumber n={p.index + 1} />
          <h3 className="min-w-0 flex-1 break-words font-bold">{topic.title}</h3>
          <RowActions
            name={topic.title}
            onUp={move("topic")(p.siblings, p.index, -1)}
            onDown={move("topic")(p.siblings, p.index, 1)}
            onRename={() => setRenaming(true)}
            onDelete={() => a.remove.mutate(undefined)}
          />
        </div>
      )}
      <ul className="space-y-1">
        {topic.lessons.map((l, i) => (
          <LessonRow
            key={l.id}
            lesson={l}
            ids={lessonIds}
            index={i}
            move={move("lesson")}
            onDelete={() => a.removeLesson.mutate(l.id)}
          />
        ))}
        <TopicTestRow topicId={topic.id} count={topic.questionCount} />
      </ul>
      <InlineForm
        label="Dars"
        placeholder="Yangi dars nomi"
        busy={a.addLesson.isPending}
        onSubmit={(t) => a.addLesson.mutate(t)}
      />
      {error && <p className="text-sm text-danger">{error.message}</p>}
    </section>
  );
}
