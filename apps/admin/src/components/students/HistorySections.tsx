import type { AdminStudentCard } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { Link } from "react-router-dom";
import { Badge } from "../ui";

/** Yopilgan haftalik testlar: ball va o'rin; topshirmagani ham ko'rinadi (T-111) */
export function WeeklySection({ c }: { c: AdminStudentCard }) {
  if (!c.weekly.length) return null;
  return (
    <Block title="Haftalik testlar" testId="card-weekly">
      <ul className="divide-y divide-hint/10 text-sm">
        {c.weekly.map((w) => (
          <li key={w.id} className="flex items-center gap-2 py-1.5">
            <Link to={`/weekly/${w.id}`} className="min-w-0 flex-1 truncate font-semibold text-link">
              {w.title}
            </Link>
            {w.submitted ? (
              <>
                <span className="font-bold tabular-nums">
                  {w.score}/{w.total}
                </span>
                <span className="text-xs text-hint">
                  {w.place}/{w.participants}-oʻrin
                </span>
              </>
            ) : (
              <Badge tone="danger">Topshirmagan</Badge>
            )}
          </li>
        ))}
      </ul>
    </Block>
  );
}

/** Yopilgan mock'lar: shkala balli va daraja; kam qatnashchida "taxminiy" (T-112, BR-M05) */
export function MocksSection({ c }: { c: AdminStudentCard }) {
  if (!c.mocks.length) return null;
  return (
    <Block title="Mock imtihonlar" testId="card-mocks">
      <ul className="divide-y divide-hint/10 text-sm">
        {c.mocks.map((m) => (
          <li key={m.id} className="flex items-center gap-2 py-1.5">
            <Link to={`/mocks/${m.id}`} className="min-w-0 flex-1 truncate font-semibold text-link">
              {m.title}
            </Link>
            <span className="font-bold tabular-nums">
              {m.scaled}/{m.scaleMax}
            </span>
            {m.grade && <Badge tone="brand">{m.grade}</Badge>}
            {m.approx && <span className="text-xs text-hint">taxminiy</span>}
          </li>
        ))}
      </ul>
    </Block>
  );
}
