import type {
  AttemptSummary,
  StudentMockRow,
  StudentOfflineResult,
  StudentQuickRow,
  StudentWeeklyRow,
} from "@samarqand/shared";

/** Natijalar ro'yxatining bitta qatori: test turi qanday bo'lmasin, bir xil ko'rinadi (T-345) */
export interface ResultItem {
  key: string;
  to: string;
  title: string;
  kind: string;
  /** "8/10", "7,5 ball", "B" yoki natija hali ochilmagan bo'lsa izoh */
  score: string;
  /** 0..100: rang uchun; null bo'lsa neytral */
  percent: number | null;
  /** Saralash uchun (yangisi tepada) */
  at: string;
  /** Qog'ozda yozilgan */
  paper?: boolean;
  place?: number;
}

/** Sana yoki ISO vaqt → Toshkent sanasi (YYYY-MM-DD) */
export const resultDay = (at: string) =>
  at.length === 10 ? at : new Date(new Date(at).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);
const num = (n: number) => String(n).replace(".", ",");

export function quickResults(list: StudentQuickRow[]): ResultItem[] {
  return list.flatMap((t) =>
    t.attempt?.submitted
      ? [
          {
            key: `q-${t.id}`,
            to: `/quick/${t.id}`,
            title: t.title,
            kind: "Ilovada",
            score:
              t.attempt.score === null
                ? "Natija keyin"
                : `${num(t.attempt.score)}/${num(t.attempt.maxScore ?? 0)}`,
            percent: t.attempt.score === null ? null : pct(t.attempt.score, t.attempt.maxScore ?? 0),
            at: t.closesAt ?? t.opensAt ?? "",
          },
        ]
      : [],
  );
}

export function weeklyResults(list: StudentWeeklyRow[]): ResultItem[] {
  return list.flatMap((t) =>
    t.my.submitted || (t.status === "CLOSED" && t.my.started)
      ? [
          {
            key: `w-${t.id}`,
            to: `/weekly/${t.id}`,
            title: t.title,
            kind: "Haftalik",
            score: t.my.score === null ? "Natija keyin" : `${t.my.score}/${t.questionCount}`,
            percent: t.my.score === null ? null : pct(t.my.score, t.questionCount),
            at: t.closesAt,
          },
        ]
      : [],
  );
}

export function mockResults(list: StudentMockRow[]): ResultItem[] {
  return list.flatMap((t) =>
    t.my.submitted || (t.status === "CLOSED" && t.my.started)
      ? [
          {
            key: `m-${t.id}`,
            to: `/mocks/${t.id}`,
            title: t.title,
            kind: "Sinov imtihoni",
            score:
              t.my.scaled === null ? "Natija keyin" : `${t.my.scaled}${t.my.grade ? ` · ${t.my.grade}` : ""}`,
            percent: null,
            at: t.closesAt,
          },
        ]
      : [],
  );
}

export function topicResults(list: AttemptSummary[]): ResultItem[] {
  return list.map((r) => ({
    key: `t-${r.id}`,
    to: `/attempts/${r.id}`,
    title: r.topicTitle,
    kind: "Mavzu testi",
    score: r.checkable ? `${r.correct}/${r.checkable}` : "—",
    percent: pct(r.correct, r.checkable),
    at: r.submittedAt,
  }));
}

export function offlineResults(list: StudentOfflineResult[]): ResultItem[] {
  return list.map((r) => ({
    key: `o-${r.id}`,
    to: `/offline/${r.id}`,
    title: r.title,
    kind: "Qogʻozda",
    score: `${num(r.score)}/${r.scaleMax}`,
    percent: r.percent,
    at: r.date,
    paper: true,
    place: r.place,
  }));
}

export const byNewest = (a: ResultItem, b: ResultItem) => b.at.localeCompare(a.at);
