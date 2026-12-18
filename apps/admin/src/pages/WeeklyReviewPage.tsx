import type { ReviewItem } from "@samarqand/shared";
import { Chips, EmptyState, Segment } from "@samarqand/ui";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { ReviewCard } from "../components/review/ReviewCard";
import { ReviewList } from "../components/review/ReviewList";
import { Foot } from "../components/offline/paper/Foot";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { ErrorState, SkeletonList } from "../components/ui";
import {
  filterItems,
  isFlagged,
  ofQuestion,
  questionChoices,
  useReview,
  type ReviewFilter,
} from "../lib/review";

const key = (i: ReviewItem) => `${i.attemptId}:${i.questionId}`;

/** panel-17, bitta ekranda bitta yechim: navbat shu ro'yxatning suratidan olinadi (baho qo'yilgach ro'yxat siljimasin) */
function Focus(p: { queue: string[]; items: ReviewItem[]; testId: string; onExit: () => void }) {
  const [at, setAt] = useState(0);
  const item = p.items.find((i) => key(i) === p.queue[at]);
  const next = () => (at + 1 < p.queue.length ? setAt(at + 1) : p.onExit());
  return (
    <Bleed>
      <PageHead
        title={item ? `${item.order + 1}-savol` : "Tekshirish"}
        sub={`${at + 1} / ${p.queue.length}`}
      />
      <div className="mx-4 h-1.5 rounded-full bg-track md:mx-0">
        <div
          className="h-full rounded-full bg-brand"
          style={{ width: `${((at + 1) / p.queue.length) * 100}%` }}
        />
      </div>
      {item ? (
        <ReviewCard item={item} testId={p.testId} onDone={next} />
      ) : (
        <EmptyState title="Javob topilmadi" hint="Ro'yxatga qaytib, qayta oching" />
      )}
      <Foot>
        <button type="button" onClick={p.onExit} className="min-h-10 w-full text-sub font-semibold text-link">
          Roʻyxatga qaytish
        </button>
      </Foot>
    </Bleed>
  );
}

function Filters(p: {
  all: ReviewItem[];
  tab: ReviewFilter;
  setTab: (t: ReviewFilter) => void;
  qid: string;
  setQid: (q: string) => void;
}) {
  const items = ofQuestion(p.all, p.qid);
  const n = (f: ReviewFilter) => filterItems(items, f).length;
  const choices = questionChoices(p.all);
  return (
    <>
      <Segment
        label="Javoblar"
        options={[
          { value: "TODO", label: `Kutyapti ${n("TODO")}` },
          { value: "FLAGGED", label: `Shubhali ${n("FLAGGED")}` },
          { value: "ALL", label: `Hammasi ${n("ALL")}` },
        ]}
        value={p.tab}
        onChange={p.setTab}
        className="mx-4 md:mx-0"
      />
      {/* T-102: bitta savolni hamma o'quvchida ketma-ket tekshirish: baho izchil bo'ladi */}
      {choices.length > 1 && (
        <Chips
          label="Savol"
          options={[
            { value: "", label: "Hamma savol" },
            ...choices.map((c) => ({
              value: c.id,
              label: `${c.n}-savol`,
              count: filterItems(ofQuestion(p.all, c.id), "TODO").length,
            })),
          ]}
          value={p.qid}
          onChange={p.setQid}
        />
      )}
    </>
  );
}

/** Ustoz navbati (BR-W05, W06): shubhalilar birinchi, oxirgi so'z ustozda */
export function WeeklyReviewPage() {
  const { id = "" } = useParams();
  const q = useReview(id);
  const [tab, setTab] = useState<ReviewFilter>("TODO");
  const [qid, setQid] = useState("");
  const [queue, setQueue] = useState<string[] | null>(null);
  const all = q.data?.items ?? [];
  const shown = filterItems(ofQuestion(all, qid), tab);
  if (queue) return <Focus queue={queue} items={all} testId={id} onExit={() => setQueue(null)} />;
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to={`/weekly/${id}`} label="Test" />
      </div>
      <PageHead
        title="Tekshirish"
        sub={q.data && `${q.data.title} · shubhali: ${all.filter(isFlagged).length}`}
      />
      <Filters all={all} tab={tab} setTab={setTab} qid={qid} setQid={setQid} />
      {q.isPending && <SkeletonList />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && shown.length === 0 && (
        <EmptyState title="Bu yerda javob yoʻq" hint="Topshirilgan javoblar shu yerda chiqadi" />
      )}
      <ReviewList
        items={shown}
        onOpen={(i) => setQueue([key(i), ...shown.map(key).filter((k) => k !== key(i))])}
      />
      {shown.length > 0 && (
        <Foot>
          <button
            type="button"
            className="tap min-h-btn w-full rounded-ctl bg-brand font-semibold text-white"
            onClick={() => setQueue(shown.map(key))}
          >
            Tekshirishni boshlash
          </button>
        </Foot>
      )}
    </Bleed>
  );
}
