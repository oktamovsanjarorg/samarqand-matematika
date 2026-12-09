import type { MyStats } from "@samarqand/shared";
import { Link } from "react-router-dom";

export function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card flex-1 text-center">
      <p className="text-2xl font-extrabold text-brand">{value}</p>
      <p className="text-xs text-hint">{label}</p>
    </div>
  );
}

const barTone = (p: number) => (p >= 80 ? "bg-success" : p >= 60 ? "bg-brand" : "bg-danger");

/** Mavzular: eng yaxshi natija, pasti birinchi — qayta ishlash uchun */
export function Topics({ topics }: { topics: MyStats["topics"] }) {
  return (
    <section className="card space-y-3" data-testid="topics">
      <h2 className="font-bold">Mavzular boʻyicha</h2>
      {topics.map((t) => (
        <Link key={t.topicId} to={`/topics/${t.topicId}/test`} className="tap block space-y-1">
          <div className="flex items-baseline gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate font-semibold">{t.topicTitle}</span>
            <span className="text-xs text-hint">{t.attempts} marta</span>
            <span className="w-10 text-right font-bold">
              {t.bestPercent === null ? "—" : `${t.bestPercent}%`}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-hint/15">
            <div
              className={`h-full rounded-full ${barTone(t.bestPercent ?? 0)}`}
              style={{ width: `${t.bestPercent ?? 0}%` }}
            />
          </div>
        </Link>
      ))}
      <p className="text-xs text-hint">Eng yaxshi natija. 60% dan past mavzuni qayta ishlang.</p>
    </section>
  );
}
