import type { MyStats } from "@samarqand/shared";
import { Block, cx } from "@samarqand/ui";
import { Link } from "react-router-dom";

const barTone = (p: number) => (p >= 80 ? "bg-success" : p >= 60 ? "bg-brand" : "bg-danger");

/** Mavzular: eng yaxshi natija, pasti birinchi — qayta ishlash uchun */
export function Topics({ topics }: { topics: MyStats["topics"] }) {
  return (
    <Block title="Mavzular boʻyicha" testId="topics">
      <div className="space-y-3">
        {topics.map((t) => (
          <Link key={t.topicId} to={`/topics/${t.topicId}/test`} className="tap block space-y-1">
            <div className="flex items-baseline gap-2 text-sub">
              <span className="min-w-0 flex-1 truncate font-semibold">{t.topicTitle}</span>
              <span className="text-hint">{t.attempts} marta</span>
              <span className="w-10 text-right font-bold">
                {t.bestPercent === null ? "—" : `${t.bestPercent}%`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-soft">
              <div
                className={cx("h-full rounded-full", barTone(t.bestPercent ?? 0))}
                style={{ width: `${t.bestPercent ?? 0}%` }}
              />
            </div>
          </Link>
        ))}
        <p className="text-sub text-hint">Eng yaxshi natija. 60% dan past mavzuni qayta ishlang.</p>
      </div>
    </Block>
  );
}
