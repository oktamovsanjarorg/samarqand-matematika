import type { ChildResultRow, ChildSummary } from "@samarqand/shared";
import { uzDate } from "../../lib/time";

const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

export function scoreText(r: ChildResultRow): string {
  if (r.missed) return "";
  return r.max ? `${num(r.score)}/${num(r.max)}` : "Tekshirilmoqda";
}

/** O'rin faqat reytingli testda bor: qog'ozdagi (offline) va haftalik */
export function placeOf(r: ChildResultRow, s: ChildSummary) {
  const offline = s.offline.find((o) => `offline-${o.id}` === r.key);
  if (offline) return { place: offline.place, participants: offline.participants };
  const weekly = s.weekly.find((w) => `weekly-${w.id}` === r.key);
  return weekly?.place ? { place: weekly.place, participants: weekly.participants } : null;
}

/** Mock va qog'ozdagi testda daraja ham bor; qatnashchi kam mockda u taxminiy (BR-M05) */
function gradeOf(r: ChildResultRow, s: ChildSummary) {
  const mock = s.mocks.find((m) => `mock-${m.id}` === r.key);
  if (mock?.grade) return `${mock.grade} daraja${mock.approx ? " (taxminiy)" : ""}`;
  const grade = s.offline.find((o) => `offline-${o.id}` === r.key)?.grade;
  return grade ? `${grade} daraja` : null;
}

/** Ro'yxat qatorining ikkinchi qatori: "14-dekabr, 8-oʻrin" yoki "Topshirmagan" */
export function resultSub(r: ChildResultRow, s: ChildSummary): string {
  if (r.missed) return "Topshirmagan";
  const p = placeOf(r, s);
  return [uzDate(r.date), p && `${p.place}-oʻrin`, gradeOf(r, s)].filter(Boolean).join(", ");
}

/** Oxirgi test ostidagi gap: nechanchi o'rin va shu turdagi oldingisida qanday edi */
export function lastSub(rows: ChildResultRow[], s: ChildSummary): string {
  const [last, ...older] = rows;
  if (!last) return "";
  const now = placeOf(last, s);
  if (!now) return resultSub(last, s);
  const text = `${now.participants} kishidan ${now.place}-oʻrin`;
  const before = older.find((r) => r.kind === last.kind && placeOf(r, s));
  const was = before && placeOf(before, s);
  return was ? `${text}, oldingisida ${was.place}-oʻrin` : text;
}
