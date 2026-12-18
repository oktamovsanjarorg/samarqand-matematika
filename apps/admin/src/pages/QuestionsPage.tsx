import type { AdminQuestionRow } from "@samarqand/shared";
import { Tag } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { MathText } from "../components/MathText";
import { RowActions } from "../components/RowActions";
import { PublishDrafts } from "../components/PublishDrafts";
import { QuestionImport } from "../components/QuestionImport";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { EmptyState, ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { moved, reorder, useTree } from "../lib/content";
import { DIFFICULTY_LABELS, TYPE_LABELS, manualBadge } from "../lib/questions";
import { BackLink } from "../components/BackNav";

function useQuestions(topicId: string) {
  const qc = useQueryClient();
  const key = ["questions", topicId];
  const done = { onSuccess: () => qc.invalidateQueries({ queryKey: key }) };
  return {
    list: useQuery({
      queryKey: key,
      queryFn: () => api.get<AdminQuestionRow[]>(`/admin/topics/${topicId}/questions`),
    }),
    order: useMutation({ mutationFn: reorder, ...done }),
    remove: useMutation({ mutationFn: (id: string) => api.del(`/admin/questions/${id}`), ...done }),
  };
}

function QuestionRow(p: {
  q: AdminQuestionRow;
  n: number;
  onUp?: () => void;
  onDown?: () => void;
  onDelete: () => void;
}) {
  const { q } = p;
  return (
    <li className="flex items-start gap-2 px-4 py-3" data-testid="question">
      <Link to={`/content/questions/${q.id}`} className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap gap-1">
          <Tag>{TYPE_LABELS[q.type]}</Tag>
          <Tag>{DIFFICULTY_LABELS[q.difficulty]}</Tag>
          {manualBadge(q) && <Tag tone="warn">Ustoz tekshiradi</Tag>}
          {!q.isPublished && <Tag tone="warn">Qoralama</Tag>}
        </div>
        <MathText text={q.text} className="line-clamp-3 text-sm" />
      </Link>
      <RowActions name={`${p.n}-savol`} onUp={p.onUp} onDown={p.onDown} onDelete={p.onDelete} />
    </li>
  );
}

export function QuestionsPage() {
  const { topicId = "" } = useParams();
  const { list, order, remove } = useQuestions(topicId);
  const topic = useTree()
    .data?.flatMap((c) => c.topics)
    .find((t) => t.id === topicId);
  const rows = list.data ?? [];
  const ids = rows.map((q) => q.id);
  const move = (i: number, dir: -1 | 1) => {
    const next = moved(ids, i, dir);
    return next ? () => order.mutate({ kind: "question", ids: next }) : undefined;
  };
  const error = order.error ?? remove.error;

  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to="/content" label="Kontent" />
      </div>
      <PageHead title={`Savollar: ${topic?.title ?? ""}`}>
        <Link
          to={`/content/topics/${topicId}/questions/new`}
          className="tap flex min-h-11 shrink-0 items-center gap-2 rounded-ctl bg-brand px-3.5 text-sm font-semibold text-white"
        >
          <Plus size={16} aria-hidden="true" /> Yangi savol
        </Link>
      </PageHead>
      <div className="space-y-2.5 px-4 md:px-0">
        <QuestionImport topicId={topicId} />
        <PublishDrafts topicId={topicId} drafts={rows.filter((q) => !q.isPublished).length} />
      </div>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error.message}
        </p>
      )}
      {list.isPending && <SkeletonList />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && (
        <EmptyState title="Savol yoʻq" hint="Mavzu testi uchun savollar qoʻshing" />
      )}
      <ul className="divide-y divide-line bg-section md:rounded-block">
        {rows.map((q, i) => (
          <QuestionRow
            key={q.id}
            q={q}
            n={i + 1}
            onUp={move(i, -1)}
            onDown={move(i, 1)}
            onDelete={() => remove.mutate(q.id)}
          />
        ))}
      </ul>
    </Bleed>
  );
}
