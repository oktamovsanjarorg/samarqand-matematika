import { LONG_DEBT_DAYS, STUDYING_SNOOZE_DAYS, type DebtReviewRow } from "@samarqand/shared";
import { Block, Button, EmptyState, ErrorState } from "@samarqand/ui";
import { useState } from "react";
import { Link } from "react-router-dom";
import { BackFrom, BackLink } from "../components/BackNav";
import { useDebtReview } from "../components/billing/LongDebtors";
import { ReviewRow } from "../components/billing/ReviewRow";
import { ArchiveSheet } from "../components/students/ArchiveSheet";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { SkeletonList } from "../components/ui";
import { useStudying } from "../lib/archive";

interface Selection {
  has: (id: string) => boolean;
  /** Hammasi belgilangan bo'lsa olib tashlaydi, aks holda hammasini belgilaydi */
  toggle: (ids: string[]) => void;
}

function Group({ title, rows, sel }: { title: string; rows: DebtReviewRow[]; sel: Selection }) {
  if (!rows.length) return null;
  const all = rows.every((r) => sel.has(r.id));
  return (
    <Block
      title={`${title}: ${rows.length}`}
      flush
      action={
        <button
          type="button"
          onClick={() => sel.toggle(rows.map((r) => r.id))}
          aria-label={`${title}: ${all ? "belgilarni olish" : "hammasini belgilash"}`}
          className="tap min-h-11 shrink-0 text-sub font-semibold text-link"
        >
          {all ? "Belgilarni olish" : "Hammasini belgilash"}
        </button>
      }
    >
      <ul>
        {rows.map((s) => (
          <ReviewRow key={s.id} s={s} checked={sel.has(s.id)} onToggle={() => sel.toggle([s.id])} />
        ))}
      </ul>
    </Block>
  );
}

/** Pastda yopishqoq panel: belgilanganlar bilan nima qilish */
function Actions(p: { n: number; busy: boolean; onArchive: () => void; onStudying: () => void }) {
  return (
    <div
      data-testid="review-actions"
      className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 space-y-2 border-t border-line bg-section px-4 py-3 shadow-lg md:rounded-block lg:bottom-4"
    >
      <p className="text-sub font-semibold">{p.n} oʻquvchi belgilandi</p>
      <div className="grid grid-cols-2 gap-2">
        <Button className="!px-2" variant="secondary" onClick={p.onStudying} disabled={p.busy}>
          Hali oʻqiyapti
        </Button>
        <Button className="!px-2" onClick={p.onArchive} disabled={p.busy}>
          Arxivlash
        </Button>
      </div>
    </div>
  );
}

function Review({ rows }: { rows: DebtReviewRow[] }) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState(false);
  const studying = useStudying();
  // Ro'yxatdan chiqqan o'quvchi (to'lagan, arxivlangan) belgilanganlar orasida qolmaydi
  const chosen = rows.filter((r) => picked.has(r.id));
  const clear = () => setPicked(new Set());
  const sel: Selection = {
    has: (id) => picked.has(id),
    toggle: (ids) => {
      const next = new Set(picked);
      const all = ids.every((id) => next.has(id));
      for (const id of ids)
        if (all) next.delete(id);
        else next.add(id);
      setPicked(next);
    },
  };
  return (
    <>
      <p className="px-4 text-sub text-hint md:px-0">
        Ketganlarni belgilab arxivlang. «Hali oʻqiyapti» desangiz, {STUDYING_SNOOZE_DAYS} kun bu roʻyxatda
        chiqmaydi, lekin qarzdorlarda qoladi.
      </p>
      <Group title="Darsga kelmayapti" rows={rows.filter((r) => !r.came30)} sel={sel} />
      <Group title="Darsga kelyapti" rows={rows.filter((r) => r.came30)} sel={sel} />
      {chosen.length > 0 && (
        <Actions
          n={chosen.length}
          busy={studying.isPending}
          onArchive={() => setAsking(true)}
          onStudying={() =>
            studying.mutate(
              chosen.map((r) => r.id),
              { onSuccess: clear },
            )
          }
        />
      )}
      <ArchiveSheet students={asking ? chosen : []} onClose={() => setAsking(false)} onDone={clear} />
    </>
  );
}

function Content() {
  const q = useDebtReview();
  if (q.isPending) return <SkeletonList rows={4} />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (!q.data.length)
    return (
      <EmptyState
        title="Hammasi koʻrib chiqilgan"
        hint={`${LONG_DEBT_DAYS} kundan beri toʻlamagan oʻquvchi shu yerda chiqadi`}
      />
    );
  return <Review rows={q.data} />;
}

/** T-406 (BR-B14): uzoq qarzdorlarni bir joyda ko'rib chiqish: ketgan bo'lsa arxiv, aks holda "Hali o'qiyapti" */
export function DebtReviewPage() {
  return (
    <BackFrom label="Uzoq qarzdorlar">
      <Bleed>
        <div className="px-4 md:px-0">
          <BackLink to="/payments" label="Toʻlovlar" />
        </div>
        <PageHead title="Uzoq qarzdorlar" sub={`${LONG_DEBT_DAYS} kundan beri toʻlamaganlar`} />
        <Content />
        <Link
          to="/students?filter=archived"
          className="flex min-h-tap items-center px-4 text-sub font-semibold text-link md:px-0"
        >
          Arxivdagi oʻquvchilar
        </Link>
      </Bleed>
    </BackFrom>
  );
}
