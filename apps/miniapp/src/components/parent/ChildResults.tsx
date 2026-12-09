import type { ChildSummary } from "@samarqand/shared";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatDay } from "../../lib/me";

const pct = (c: number, of: number) => (of ? Math.round((c / of) * 100) : 0);

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card py-3">
      <h3 className="pb-1 font-extrabold">{title}</h3>
      <ul className="divide-y divide-hint/10 text-sm">{children}</ul>
    </section>
  );
}

/** Natija qatori: nomi, izoh, ball va to'g'ri foiz chizig'i */
function Row(p: { title: string; note?: string; score: string; percent?: number; testId?: string }) {
  return (
    <li className="space-y-1 py-2" data-testid={p.testId}>
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 break-words font-semibold">{p.title}</span>
        <span className="shrink-0 font-bold tabular-nums">{p.score}</span>
      </div>
      {p.note && <p className="text-xs text-hint">{p.note}</p>}
      {p.percent !== undefined && (
        <div className="h-1.5 overflow-hidden rounded-full bg-hint/15" aria-hidden="true">
          <div
            className={`h-full rounded-full ${p.percent >= 70 ? "bg-success" : p.percent >= 50 ? "bg-accent" : "bg-danger"}`}
            style={{ width: `${p.percent}%` }}
          />
        </div>
      )}
    </li>
  );
}

function Weekly({ s }: { s: ChildSummary }) {
  if (!s.weekly.length) return null;
  return (
    <Group title="Haftalik testlar">
      {s.weekly.map((w) => (
        <Row
          key={w.id}
          title={w.title}
          score={w.submitted ? `${w.score}/${w.total}` : "Topshirmagan"}
          note={w.submitted && w.place ? `${w.place}/${w.participants}-oʻrin` : undefined}
          percent={w.submitted ? pct(w.score, w.total) : undefined}
        />
      ))}
    </Group>
  );
}

function Mocks({ s }: { s: ChildSummary }) {
  if (!s.mocks.length) return null;
  return (
    <Group title="Mock imtihonlar">
      {s.mocks.map((m) => (
        <Row
          key={m.id}
          testId="child-mock"
          title={m.title}
          score={`${m.scaled}/${m.scaleMax}${m.grade ? ` · ${m.grade}` : ""}`}
          note={m.approx ? "taxminiy (qatnashchi kam)" : undefined}
          percent={pct(m.scaled, m.scaleMax)}
        />
      ))}
    </Group>
  );
}

/** Ustoz fayl bilan bergan testlar (T-350) */
function Quick({ s }: { s: ChildSummary }) {
  if (!s.quick.length) return null;
  return (
    <Group title="Testlar">
      {s.quick.map((q) => (
        <Row
          key={q.id}
          title={q.title}
          note={formatDay(q.submittedAt)}
          score={`${String(q.score).replace(".", ",")}/${String(q.maxScore).replace(".", ",")}`}
          percent={pct(q.score, q.maxScore)}
        />
      ))}
    </Group>
  );
}

function Topics({ s }: { s: ChildSummary }) {
  return (
    <Group
      title={`Mavzu testlari: ${s.tests} ta${s.averagePercent === null ? "" : `, oʻrtacha ${s.averagePercent}%`}`}
    >
      {s.recent.map((a) => (
        <Row
          key={a.id}
          title={a.topicTitle}
          note={formatDay(a.submittedAt)}
          score={`${pct(a.correct, a.checkable)}%`}
          percent={pct(a.correct, a.checkable)}
        />
      ))}
    </Group>
  );
}

function Offline({ s }: { s: ChildSummary }) {
  if (!s.offline.length) return null;
  return (
    <Group title="Offline testlar">
      {s.offline.map((o) => (
        <li key={o.id}>
          <Link to={`/offline/${o.id}`} className="tap flex items-baseline gap-2 py-2">
            <span className="min-w-0 flex-1 break-words font-semibold">{o.title}</span>
            <span className="shrink-0 font-bold tabular-nums">
              {o.score}/{o.scaleMax}
              {o.grade ? ` · ${o.grade}` : ""}
            </span>
            <span className="shrink-0 text-xs text-hint">
              {o.place}/{o.participants}-oʻrin
            </span>
          </Link>
        </li>
      ))}
    </Group>
  );
}

/** T-303: natijalar turlari bo'yicha, foiz chizig'i bilan; takrorlash kerak bo'lgan mavzular oxirida */
export function ChildResults({ s }: { s: ChildSummary }) {
  return (
    <div className="space-y-4" data-testid="child-results">
      <Quick s={s} />
      <Weekly s={s} />
      <Mocks s={s} />
      <Topics s={s} />
      <Offline s={s} />
      {s.weak.length > 0 && (
        <Group title="Takrorlash kerak">
          {s.weak.map((w) => (
            <Row
              key={w.topicTitle}
              title={w.topicTitle}
              score={`${w.percent}%`}
              note={`${w.total} ta savoldan`}
              percent={w.percent}
            />
          ))}
        </Group>
      )}
    </div>
  );
}
