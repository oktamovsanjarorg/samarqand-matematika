import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { Block, Chips, Tag } from "@samarqand/ui";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { fmtScore } from "../../lib/offline";
import { SearchBox } from "../SearchBox";
import { AssignStudent } from "./AssignStudent";
import { ResultCard } from "./ResultCard";
import { signed, type Previous } from "./view/usePrevious";

const norm = (s: string) => s.toLowerCase().replace(/[ʻʼ'`’‘]/g, "");

function Line(p: {
  t: AdminOfflineTestDetail;
  r: AdminOfflineTestDetail["rows"][number];
  open: boolean;
  toggle: () => void;
  d: number | undefined;
}) {
  const { r, t, d } = p;
  return (
    <li className="border-t border-line px-4 py-2.5 first:border-t-0" data-testid="offline-row">
      <div className="flex min-h-11 items-center gap-3">
        <b className="w-6 text-brand">{r.rank}</b>
        <button type="button" className="min-w-0 flex-1 text-left" aria-expanded={p.open} onClick={p.toggle}>
          <span className="block truncate font-[550]">{r.name}</span>
          <span className="block text-sub text-hint">
            {r.correct} toʻgʻri · {r.wrong} xato · {r.blank} boʻsh · {fmtScore(r.percent)}%
          </span>
        </button>
        {d !== undefined && signed(d) && <Tag tone={d > 0 ? "ok" : "bad"}>{signed(d)}</Tag>}
        <b className="w-10 text-right tabular-nums">{fmtScore(r.score)}</b>
        {r.grade && <Tag tone="ok">{r.grade}</Tag>}
        <ChevronDown
          size={16}
          className={`shrink-0 text-hint ${p.open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </div>
      <div className="pl-9">
        <AssignStudent
          testId={t.id}
          resultId={r.id}
          userName={r.userName}
          userId={r.userId}
          rowName={r.name}
          notifiedAt={r.notifiedAt}
        />
      </div>
      {p.open && (
        <div className="mt-2">
          <ResultCard t={t} r={r} />
        </div>
      )}
    </li>
  );
}

/** Natijalar: o'rin, ism, oldingi testdan farqi, ball; qatorni bosganda natija kartasi */
export function ResultsList({ t, prev }: { t: AdminOfflineTestDetail; prev?: Previous }) {
  const [open, setOpen] = useState<string | null>(null);
  const [only, setOnly] = useState<"all" | "lost">("all");
  const [q, setQ] = useState("");
  const rows = t.rows
    .filter((r) => only === "all" || !r.userId)
    .filter((r) => !q.trim() || norm(`${r.name} ${r.userName ?? ""}`).includes(norm(q.trim())));
  const lost = t.count - t.matched;
  return (
    <>
      <div className="px-4 md:px-0">
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Ism boʻyicha qidirish"
          label="Natijalardan qidirish"
        />
      </div>
      {lost > 0 && (
        <Chips
          label="Koʻrsatish"
          options={[
            { value: "all", label: "Hammasi", count: t.count },
            { value: "lost", label: "Moslanmaganlar", count: lost },
          ]}
          value={only}
          onChange={setOnly}
        />
      )}
      <Block title={prev ? `Ball va ${prev.title}ga nisbatan farqi` : "Ball"} flush>
        {!rows.length && <p className="px-4 pb-4 text-hint">Topilmadi</p>}
        <ul>
          {rows.map((r) => (
            <Line
              key={r.id}
              t={t}
              r={r}
              open={open === r.id}
              toggle={() => setOpen(open === r.id ? null : r.id)}
              d={r.userId ? prev?.diff.get(r.userId) : undefined}
            />
          ))}
        </ul>
      </Block>
    </>
  );
}
