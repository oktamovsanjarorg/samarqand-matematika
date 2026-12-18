import { EmptyState, ErrorState } from "@samarqand/ui";
import { useState } from "react";
import { Link } from "react-router-dom";
import { BackFrom, BackLink } from "../components/BackNav";
import { useReviewQueue } from "../components/students/Inbox";
import { Newcomer } from "../components/students/Newcomer";
import { ParentLinkCard } from "../components/students/ParentLinkCard";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { SkeletonList } from "../components/ui";
import { activeGroups, useGroups } from "../lib/groups";

function QueueState(p: { error: Error | null; ready: boolean; count: number }) {
  if (p.error) return <ErrorState message={p.error.message} />;
  if (!p.ready) return <SkeletonList rows={3} />;
  if (p.count) return null;
  return (
    <EmptyState
      title="Hammasi koʻrib chiqilgan"
      hint="Yangi oʻquvchi botga kirsa yoki ota-ona soʻrov yuborsa, shu yerga tushadi"
    />
  );
}

/** R-08 (panel-07): yangi o'quvchilar va ota-ona so'rovlari bitta navbatda */
export function ReviewQueuePage() {
  const { news, parents } = useReviewQueue();
  const groups = useGroups();
  const [merged, setMerged] = useState<string | null>(null);
  const students = news.data ?? [];
  const links = parents.data ?? [];
  const ready = !!news.data && !!parents.data;
  return (
    <BackFrom label="Koʻrib chiqish">
      <Bleed>
        <div className="px-4 md:px-0">
          <BackLink to="/students" label="Bot foydalanuvchilar" />
        </div>
        <PageHead title="Koʻrib chiqish" sub={ready && `${students.length + links.length} ta soʻrov`} />
        {merged && (
          <p role="status" className="bg-success/10 px-4 py-2.5 text-sub font-semibold text-success">
            ✅ {merged}
          </p>
        )}
        <QueueState
          error={news.error ?? parents.error}
          ready={ready}
          count={students.length + links.length}
        />
        {students.length > 0 && (
          <p className="px-4 text-sub text-hint md:px-0">
            Oʻquvchingiz boʻlsa, guruhini tanlang. Begona boʻlsa, bloklang yoki oʻchiring.
          </p>
        )}
        <ul className="flex flex-col gap-2.5">
          {students.map((s) => (
            <Newcomer key={s.id} s={s} groups={activeGroups(groups.data)} onMerged={setMerged} />
          ))}
          {links.map((l) => (
            <ParentLinkCard key={l.id} link={l} />
          ))}
        </ul>
        <Link
          to="/parents"
          className="flex min-h-tap items-center px-4 text-sub font-semibold text-link md:px-0"
        >
          Ulangan va rad etilgan ota-onalar
        </Link>
      </Bleed>
    </BackFrom>
  );
}
