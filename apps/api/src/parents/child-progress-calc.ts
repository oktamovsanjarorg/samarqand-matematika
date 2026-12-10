import type {
  AttendanceStatus,
  ChildDayMark,
  ChildPeriod,
  ChildResultRow,
  HomeworkStatus,
} from "@samarqand/shared";

/** Joriy oy va undan oldingi n-1 oyning 1-kuni, eskidan yangiga ("YYYY-MM-DD") */
export function monthStarts(today: string, n: number): string[] {
  const [y = 0, m = 1] = today.split("-").map(Number);
  return Array.from({ length: n }, (_, i) =>
    new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1)).toISOString().slice(0, 10),
  );
}

/** Ikki kun oyigacha necha oy, ikkalasi ham kiradi: "2026-11-30" va "2026-12-01" = 2 */
export function monthsBetween(from: string, to: string): number {
  const index = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return index(to) - index(from) + 1;
}

/** O'rtachaga faqat foizi bor natijalar kiradi: topshirilmagan test 0 deb sanalmaydi */
function average(rows: ChildResultRow[]): number | null {
  const percents = rows.flatMap((r) => (r.percent === null ? [] : [r.percent]));
  return percents.length ? Math.round(percents.reduce((s, p) => s + p, 0) / percents.length) : null;
}

/** Bitta davr yakuni: natijalar va davomat allaqachon shu davrniki */
export function totalOf(
  start: string,
  rows: ChildResultRow[],
  days: Omit<ChildDayMark, "note">[],
): ChildPeriod {
  const status = (s: AttendanceStatus) => days.filter((d) => d.status === s).length;
  const homework = (h: HomeworkStatus) => days.filter((d) => d.homework === h).length;
  return {
    start,
    tests: rows.filter((r) => !r.missed).length,
    averagePercent: average(rows),
    attendance: {
      came: status("PRESENT") + status("LATE"),
      late: status("LATE"),
      absent: status("ABSENT"),
    },
    homework: { done: homework("DONE"), partial: homework("PARTIAL"), notDone: homework("NOT_DONE") },
  };
}

/** Davrlar (T-350, BR-PA02): har davr o'z boshidan keyingisining boshigacha, oxirgisi bugungacha */
export function periodsOf(
  starts: string[],
  results: ChildResultRow[],
  marks: Omit<ChildDayMark, "note">[],
): ChildPeriod[] {
  return starts.map((start, i) => {
    const next = starts[i + 1];
    const inside = (x: { date: string }) => x.date >= start && (!next || x.date < next);
    return totalOf(start, results.filter(inside), marks.filter(inside));
  });
}
