import { formatQuestionList, type AdminOfflineTestDetail } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { fmtScore } from "../../lib/offline";

type T = AdminOfflineTestDetail;

/** Ustun: nom, foiz va chiziq. Yarmidan kam bo'lsa qizil (shakl bilan ham: ostida son turadi) */
export function Bar({
  label,
  hint,
  pct,
  testId,
}: {
  label: string;
  hint?: string;
  pct: number;
  testId?: string;
}) {
  return (
    <li data-testid={testId}>
      <div className="mb-1 flex justify-between gap-3">
        <span>
          {label} {hint && <span className="text-sub text-hint">({hint})</span>}
        </span>
        <b className="tabular-nums">{fmtScore(pct)}%</b>
      </div>
      <div className="h-1.5 rounded-full bg-track">
        <div
          className={`h-full rounded-full ${pct < 50 ? "bg-danger" : "bg-brand"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </li>
  );
}

/** Fan bo'limlari bo'yicha o'rtacha to'g'ri javob ulushi */
export function SectionAverages({ t }: { t: T }) {
  return (
    <ul className="space-y-3" data-testid="offline-sections">
      {t.stats.sections.map((s) => (
        <Bar key={s.title} label={s.title} hint={formatQuestionList(s.questions)} pct={s.avgPercent} />
      ))}
    </ul>
  );
}

/** Gorizontal ustunlar: soni (daraja va foiz taqsimoti) */
export function Counts({ title, items }: { title: string; items: { label: string; value: number }[] }) {
  const top = Math.max(1, ...items.map((i) => i.value));
  return (
    <Block title={title}>
      <ul className="space-y-1.5">
        {items.map((b) => (
          <li key={b.label} className="flex items-center gap-3">
            <span className="w-20 shrink-0 truncate text-sub text-hint">{b.label}</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded bg-track">
              <div className="h-full rounded bg-brand" style={{ width: `${(b.value / top) * 100}%` }} />
            </div>
            <b className="w-8 text-right tabular-nums">{b.value}</b>
          </li>
        ))}
      </ul>
    </Block>
  );
}

/** Har savol: to'g'ri yechganlar ulushi (qizil: yarmidan kam). Yarmidan kamida "−" belgisi ham bor */
export function QuestionGrid({ t }: { t: T }) {
  const tone = (p: number) =>
    p < 50 ? "bg-danger/10 text-danger" : p < 75 ? "bg-accent/10 text-accent" : "bg-success/10 text-success";
  return (
    <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10" data-testid="offline-questions">
      {t.stats.questions.map((x) => (
        <div
          key={x.q}
          title={`${x.q}-savol: ${x.correctPct}% toʻgʻri, ${x.blankPct}% boʻsh`}
          className={`rounded-lg px-1 py-1.5 text-center ${tone(x.correctPct)}`}
        >
          <p className="text-cap">{x.q}</p>
          <b>{Math.round(x.correctPct)}%</b>
        </div>
      ))}
    </div>
  );
}

/** Eng qiyin savollar (kamida bitta noto'g'ri yoki bo'sh javobi bor) */
export function hardest(t: T, n = 5) {
  return [...t.stats.questions].sort((a, b) => a.correctPct - b.correctPct).slice(0, n);
}

/** Eng zaif bo'lim va eng qiyin savol haqida bitta gap (bo'lim bo'lmasa faqat savol) */
export function weakNote(t: T): string | null {
  const sec = [...t.stats.sections].sort((a, b) => a.avgPercent - b.avgPercent)[0];
  const q = hardest(t, 1)[0];
  if (sec && sec.avgPercent < 50)
    return `${sec.title}ni darsda takrorlash kerak: oʻrtacha ${fmtScore(sec.avgPercent)}%.${q ? ` Eng qiyini ${q.q}-savol (${Math.round(q.correctPct)}%).` : ""}`;
  return q && q.correctPct < 50
    ? `Eng qiyin savol: ${q.q}-savol, ${Math.round(q.correctPct)}% yechgan.`
    : null;
}
