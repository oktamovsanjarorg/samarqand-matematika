import {
  describeResponse,
  type ChildWeeklyRow,
  type WeeklyStudentItem,
  type WeeklyStudentResult,
} from "@samarqand/shared";
import { Sheet } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { MathText } from "../MathText";
import { ProtectedImage } from "../ProtectedImage";
import { ErrorState, SkeletonList } from "../ui";

const mark = (i: WeeklyStudentItem) =>
  i.blank
    ? { sign: "–", cls: "bg-hint/10 text-hint" }
    : i.points > 0
      ? { sign: "✔", cls: "bg-success/10 text-success" }
      : { sign: "✖", cls: "bg-danger/10 text-danger" };

function Line({ label, text }: { label: string; text: string | null }) {
  return (
    <p>
      <span className="text-hint">{label}: </span>
      {text ? (
        <MathText text={text} className="inline" />
      ) : (
        <span className="text-hint">javob berilmagan</span>
      )}
    </p>
  );
}

function Item({ i }: { i: WeeklyStudentItem }) {
  const m = mark(i);
  return (
    <li className="space-y-1.5 py-3" data-testid="weekly-item">
      <div className="flex items-center gap-2">
        <span className={`rounded px-2 py-0.5 text-sm font-bold ${m.cls}`}>{m.sign}</span>
        <b>{i.order + 1}-savol</b>
        <span className="ml-auto font-bold tabular-nums">{i.points} ball</span>
      </div>
      <MathText text={i.question.text} className="text-sm" />
      <Line label="Javobi" text={describeResponse(i.question, i.response)} />
      {i.correctAnswer !== null && (
        <Line label="Toʻgʻri javob" text={describeResponse(i.question, i.correctAnswer)} />
      )}
      {i.note && <p className="text-sm text-hint">Ustoz izohi: {i.note}</p>}
      {i.photos.length > 0 && (
        <div className="flex flex-wrap gap-2" data-testid="weekly-photos">
          {i.photos.map((id, k) => (
            <ProtectedImage key={id} path={`/admin/weekly/photos/${id}`} alt={`Yechim rasmi ${k + 1}`} />
          ))}
        </div>
      )}
    </li>
  );
}

/** Kartadagi haftalik test: har savol javobi, to'g'ri javob, ✔/✖, ball va o'quvchi yuklagan yechim rasmlari */
export function WeeklyResultSheet(p: { userId: string; row: ChildWeeklyRow; onClose: () => void }) {
  const { row } = p;
  const q = useQuery({
    queryKey: ["student-weekly", p.userId, row.id],
    queryFn: () => api.get<WeeklyStudentResult>(`/admin/weekly/${row.id}/students/${p.userId}`),
    enabled: row.submitted,
  });
  return (
    <Sheet open onClose={p.onClose} title={row.title} testId="weekly-sheet">
      <p className="-mt-2 text-sm text-hint">
        {formatDate(row.closesAt).slice(0, 10)}
        {row.submitted
          ? ` · ${row.score}/${row.total} · ${row.place ?? "–"}/${row.participants}-oʻrin`
          : " · topshirmagan"}
      </p>
      {!row.submitted && <p className="text-sm">Oʻquvchi bu testni topshirmagan.</p>}
      {row.submitted && q.isPending && <SkeletonList rows={2} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && (
        <ul className="divide-y divide-hint/10">
          {q.data.items.map((i) => (
            <Item key={i.order} i={i} />
          ))}
        </ul>
      )}
      <button type="button" onClick={p.onClose} className="tap min-h-btn w-full font-semibold text-link">
        Yopish
      </button>
    </Sheet>
  );
}
