import type { AdminMockRow, AdminOfflineTestRow, AdminQuickTestRow, AdminWeeklyRow } from "@samarqand/shared";

/** R-10: ro'yxatdagi bo'limlar (panel-13) */
export type TestSection = "todo" | "open" | "done";

export interface TestRow {
  key: string;
  to: string;
  title: string;
  sub: string;
  /** Qog'ozda yoki ilovada (belgisi shunga qarab) */
  paper: boolean;
  testId: "offline-test" | "quick-row" | "weekly" | "mock";
  section: TestSection;
  tag?: { tone: "ok" | "bad" | "warn" | "neutral"; label: string };
  /** Tartib: yangisi tepada (ISO) */
  at: string;
}

const percent = (score: number, max: number) => Math.round((score / max) * 100);

export function offlineRow(t: AdminOfflineTestRow): TestRow {
  const lost = t.count - t.matched;
  const info = t.publishedAt
    ? t.avgScore === null || !t.scaleMax
      ? `${t.count} qatnashchi`
      : `oʻrtacha ${percent(t.avgScore, t.scaleMax)}%`
    : `${t.count} qatnashchi`;
  const tag = lost
    ? ({ tone: "bad", label: `${lost} ta ismi topilmadi` } as const)
    : ({ tone: "warn", label: "Eʼlon qilinmagan" } as const);
  return {
    key: `offline:${t.id}`,
    to: `/offline/${t.id}`,
    title: t.title,
    sub: `Qogʻozda, ${info}`,
    paper: true,
    testId: "offline-test",
    section: t.publishedAt ? "done" : "todo",
    tag: t.publishedAt ? undefined : tag,
    at: t.date,
  };
}

/** Qoralamada nima yetishmayapti */
function quickTodo(t: AdminQuickTestRow): string {
  if (t.keyMissing) return `kalitda ${t.keyMissing} ta javob yoʻq`;
  if (!t.pageCount && !t.fromBank) return "fayl yoʻq";
  return "nashr qilinmagan";
}

const QUICK_STATE = {
  draft: { section: "todo", tag: { tone: "warn", label: "Qoralama" } },
  upcoming: { section: "open", tag: { tone: "neutral", label: "Ochilmagan" } },
  open: { section: "open", tag: { tone: "ok", label: "Ochiq" } },
  closed: { section: "done", tag: undefined },
} as const;

export function quickRow(t: AdminQuickTestRow): TestRow {
  const state = QUICK_STATE[t.window];
  const info = t.window === "draft" ? quickTodo(t) : `${t.submitted} ta topshirdi`;
  return {
    key: `quick:${t.id}`,
    to: `/tests/${t.id}`,
    title: t.title,
    sub: `Ilovada, ${info}`,
    paper: false,
    testId: "quick-row",
    ...state,
    at: t.opensAt ?? t.createdAt,
  };
}

/** Haftalik va sinov imtihoni: bir xil holat maydonlari */
function windowRow(t: AdminWeeklyRow | AdminMockRow, kind: "weekly" | "mock"): TestRow {
  const draft = !t.isPublished;
  const open = t.status !== "CLOSED";
  const name = "templateName" in t ? t.templateName : "Haftalik";
  return {
    key: `${kind}:${t.id}`,
    to: `/${kind === "weekly" ? "weekly" : "mocks"}/${t.id}`,
    title: t.title,
    sub: `${name} · ${t.questionCount} ta savol · topshirgan: ${t.submitted}`,
    paper: false,
    testId: kind,
    section: draft ? "todo" : open ? "open" : "done",
    tag: draft
      ? { tone: "warn", label: "Qoralama" }
      : t.status === "OPEN"
        ? { tone: "ok", label: "Ochiq" }
        : t.status === "UPCOMING"
          ? { tone: "neutral", label: "Ochilmagan" }
          : undefined,
    at: t.opensAt,
  };
}

export const weeklyRow = (t: AdminWeeklyRow) => windowRow(t, "weekly");
export const mockRow = (t: AdminMockRow) => windowRow(t, "mock");

export const SECTION_TITLES: [TestSection, string][] = [
  ["todo", "Tugallash kerak"],
  ["open", "Hozir ochiq"],
  ["done", "Tugagan"],
];

export const inSection = (rows: TestRow[], section: TestSection) =>
  rows.filter((r) => r.section === section).sort((a, b) => b.at.localeCompare(a.at));
