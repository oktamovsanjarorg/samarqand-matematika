import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDay } from "../../lib/me";
import type { ResultItem } from "./results";

const tone = (p: number | null) =>
  p === null
    ? "bg-hint/10 text-text"
    : p >= 80
      ? "bg-success/10 text-success"
      : p >= 60
        ? "bg-brand/10 text-brand"
        : "bg-danger/10 text-danger";

/** Barcha turdagi testlar natijasi bitta ro'yxatda: nom, tur, sana va ball */
export function ResultList({ items }: { items: ResultItem[] }) {
  return (
    <ul className="card divide-y divide-hint/10 p-0" data-testid="results">
      {items.map((r) => (
        <li key={r.key}>
          <Link to={r.to} className="tap flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold">{r.title}</span>
              <span className="block text-xs text-hint">
                {r.kind}
                {r.at ? ` · ${formatDay(r.at)}` : ""}
              </span>
            </span>
            <span
              className={`shrink-0 rounded-lg px-2 py-1 text-sm font-bold tabular-nums ${tone(r.percent)}`}
            >
              {r.score}
            </span>
            <ChevronRight size={18} className="shrink-0 text-hint" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
