import type { AdminStudentCard, ChildWeeklyRow } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { ChevronRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../ui";
import { WeeklyResultSheet } from "./WeeklyResultSheet";

/** Yopilgan haftalik testlar: ball va o'rin; topshirmagani ham ko'rinadi (T-111) */
export function WeeklySection({ c }: { c: AdminStudentCard }) {
  const [open, setOpen] = useState<ChildWeeklyRow | null>(null);
  if (!c.weekly.length) return null;
  return (
    <Block title="Haftalik testlar" testId="card-weekly">
      <ul className="divide-y divide-hint/10 text-sm">
        {c.weekly.map((w) => (
          <li key={w.id} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setOpen(w)}
              aria-label={`${w.title}: batafsil natija`}
              className="tap flex min-h-10 min-w-0 flex-1 items-center gap-2 py-1.5 text-left"
            >
              <span className="min-w-0 flex-1 truncate font-semibold text-link">{w.title}</span>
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
              <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-hint" />
            </button>
            <Link
              to={`/weekly/${w.id}`}
              aria-label={`${w.title}: testning oʻzi`}
              className="tap grid size-10 shrink-0 place-items-center text-hint"
            >
              <ExternalLink size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      {open && <WeeklyResultSheet userId={c.student.id} row={open} onClose={() => setOpen(null)} />}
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
            {m.approx && <span className="text-xs text-hint">dastlabki</span>}
          </li>
        ))}
      </ul>
    </Block>
  );
}
