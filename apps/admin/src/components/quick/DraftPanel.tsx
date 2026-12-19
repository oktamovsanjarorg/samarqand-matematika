import { DRAFT_VERDICT_LABELS, isGuessFlag, type AdminDraftView, type DraftVerdict } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { ProtectedImage } from "../ProtectedImage";

type Item = DraftVerdict["questions"][number];

const TONE = {
  METHOD_OK: "bg-success/10 text-success",
  METHOD_ERROR: "bg-danger/10 text-danger",
  NO_WORK: "bg-accent/10 text-accent",
  UNREADABLE: "bg-hint/10 text-hint",
} as const;

function QuestionNote({ x }: { x: Item }) {
  const guess = isGuessFlag(x);
  return (
    <li className="space-y-0.5 rounded-lg border border-hint/15 p-2 text-sm" data-testid="draft-q">
      <p className="flex flex-wrap items-center gap-2">
        <b>{x.q}-savol</b>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[x.verdict]}`}>
          {DRAFT_VERDICT_LABELS[x.verdict]}
        </span>
        {guess && (
          <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">
            javob yechimdan kelib chiqmaydi
          </span>
        )}
      </p>
      {x.mistake && <p className="text-danger">Xato: {x.mistake}</p>}
      {x.note && <p className="text-hint">{x.note}</p>}
    </li>
  );
}

function Verdict({ v, flagged }: { v: DraftVerdict; flagged: number }) {
  return (
    <div className="space-y-2">
      {v.summary && <p className="text-sm">{v.summary}</p>}
      {flagged > 0 && (
        <p className="text-sm font-semibold text-accent" data-testid="draft-flagged">
          Yechimsiz belgilangan javoblar: {flagged} ta
        </p>
      )}
      <ol className="space-y-1.5" aria-label="Qoralama: savollar boʻyicha AI xulosasi">
        {v.questions.map((x) => (
          <QuestionNote key={x.q} x={x} />
        ))}
      </ol>
    </div>
  );
}

function useDisagree(testId: string, attemptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (disagreed: boolean) =>
      api.put(`/admin/quick-tests/${testId}/attempts/${attemptId}/draft-review`, { disagreed }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quick-sheet", testId, attemptId] }),
  });
}

const WAIT = {
  PENDING: "AI tekshirmoqda…",
  RUNNING: "AI tekshirmoqda…",
  FAILED: "AI tekshira olmadi. Rasmlarni oʻzingiz koʻring.",
} as const;

/** T-404: o'quvchi qoralamasi (rasmlar) va AI xulosasi yonma-yon; ustoz AI xulosasiga rozi bo'lmasligi mumkin (BR-W06) */
export function DraftPanel(p: { testId: string; attemptId: string; draft: AdminDraftView }) {
  const dis = useDisagree(p.testId, p.attemptId);
  const { photos, review } = p.draft;
  if (!photos.length) return null;
  const done = review?.status === "DONE" && review.verdict ? review : null;
  return (
    <section className="space-y-2 rounded-xl border border-hint/20 p-3" data-testid="draft-panel">
      <h4 className="text-sm font-bold">Qoralama ({photos.length} ta rasm)</h4>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="flex flex-wrap gap-2" data-testid="draft-photos">
          {photos.map((id, i) => (
            <ProtectedImage key={id} path={`/quick-draft-photos/${id}`} alt={`Qoralama ${i + 1}-rasm`} />
          ))}
        </div>
        <div className="space-y-2">
          {done?.verdict ? (
            <Verdict v={done.verdict} flagged={done.flagged} />
          ) : (
            <p className="text-sm text-hint" data-testid="draft-wait">
              {review ? WAIT[review.status === "DONE" ? "FAILED" : review.status] : "AI xulosasi yoʻq"}
            </p>
          )}
          {done && (
            <label className="flex min-h-11 items-center gap-2 text-sm" data-testid="draft-disagree">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={done.disagreed}
                disabled={dis.isPending}
                onChange={(e) => dis.mutate(e.target.checked)}
              />
              AI xulosasiga rozi emasman
            </label>
          )}
          {dis.error && <p className="text-sm text-danger">{dis.error.message}</p>}
        </div>
      </div>
    </section>
  );
}
