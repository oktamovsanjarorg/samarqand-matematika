import type { ChildDayMark, ChildPeriod, ChildProgress } from "@samarqand/shared";
import type { CardTone, WidgetCard } from "./widget-card";

const WEEKDAYS = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Sha"] as const;
const dayMonth = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
const dayName = (d: string) => `${WEEKDAYS[new Date(d).getUTCDay()]} ${dayMonth(d)}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const lessons = (p: ChildPeriod) => p.attendance.came + p.attendance.absent;
const marked = (p: ChildPeriod) => p.homework.done + p.homework.partial + p.homework.notDone;

/** Uzoq davr bir qatorda: "davomat 92%, vazifa 10/12, testlar 74%". Yozuvi yo'q qismi tushib qoladi */
function summary(p: ChildPeriod): string {
  return [
    lessons(p) ? `davomat ${Math.round((p.attendance.came / lessons(p)) * 100)}%` : null,
    marked(p) ? `vazifa ${p.homework.done}/${marked(p)}` : null,
    p.averagePercent === null ? null : `testlar ${p.averagePercent}%`,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Haftaning asosiy gapi: davomat; dars belgilanmagan haftada testlar */
function headline(w: ChildPeriod): { value: string; tone: CardTone } {
  const n = lessons(w);
  if (n)
    return {
      value: w.attendance.absent
        ? `${n} darsdan ${w.attendance.came} tasiga keldi`
        : `${n} ta darsning hammasiga keldi`,
      tone: w.attendance.absent ? (w.attendance.came ? "warn" : "bad") : "good",
    };
  if (w.tests) return { value: `${w.tests} ta test topshirdi`, tone: "none" };
  return { value: "Test topshirmadi", tone: "bad" };
}

/**
 * Ota-onaga haftalik hisobot (T-355, BR-PA03): hafta kunlari bilan, oy va butun davr bir qatordan.
 * Haftada yozuv bo'lmasa null: bo'sh xabar yuborilmaydi. Faqat kabinetdagi faktlar (BR-PA01, BR-W05).
 */
export function parentWeekCard(child: string, p: ChildProgress): WidgetCard | null {
  const week = p.weeks.at(-1);
  const month = p.months.at(-1);
  if (!week) return null;
  const days = p.days.filter((d) => d.date >= week.start);
  const results = p.results.filter((r) => r.date >= week.start);
  if (!days.length && !results.length) return null;
  const on = (match: (d: ChildDayMark) => boolean) =>
    days
      .filter(match)
      .map((d) => dayName(d.date))
      .join(", ");
  const rows: [string, string][] = [
    ["Kelmagan kunlari", on((d) => d.status === "ABSENT")],
    ["Kechikkan kunlari", on((d) => d.status === "LATE")],
    ["Uy vazifasi", marked(week) ? `${marked(week)} tadan ${week.homework.done} tasini bajargan` : ""],
    ["Vazifa qilmagan kunlari", on((d) => d.homework === "NOT_DONE")],
    ["Vazifasi chala kunlari", on((d) => d.homework === "PARTIAL")],
    ["Testlar oʻrtachasi", week.averagePercent === null ? "" : `${week.averagePercent}% (${week.tests} ta)`],
    [
      "Topshirmagan testlari",
      results
        .filter((r) => r.missed)
        .map((r) => r.title)
        .join(", "),
    ],
    ["Shu oy", month ? summary(month) : ""],
    ["Butun davr", summary(p.total)],
  ];
  const sunday = new Date(Date.parse(week.start) + 6 * 86_400_000).toISOString();
  return {
    kicker: "Haftalik hisobot",
    title: child,
    note: `${dayMonth(week.start)}–${dayMonth(sunday)}`,
    ...headline(week),
    rows: rows.filter(([, v]) => v),
  };
}

/** Boy xabar ketmasa oddiy matn: xuddi shu faktlar */
export const parentWeekText = (c: WidgetCard) =>
  [
    `📅 <b>${esc(c.title)}</b>, haftalik hisobot (${c.note}):`,
    `<b>${esc(c.value)}</b>`,
    ...(c.rows ?? []).map(([k, v]) => `${esc(k)}: ${esc(v)}`),
  ].join("\n");
