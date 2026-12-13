import type { ChildDayMark, ChildPeriod, ChildProgress } from "@samarqand/shared";
import type { CardTone, WidgetCard } from "./widget-card";

const WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"] as const;
const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
] as const;
const day = (d: string) => Number(d.slice(8, 10));
const month = (d: string) => MONTHS[Number(d.slice(5, 7)) - 1] ?? "";
/** "12-dekabr" */
const dayMonth = (d: string) => `${day(d)}-${month(d)}`;
/** "shanba, 12-dekabr" */
const dayName = (d: string) => `${WEEKDAYS[new Date(d).getUTCDay()]}, ${dayMonth(d)}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "7–13 dekabr"; oy almashsa "29-noyabr – 5-dekabr" */
const range = (a: string, b: string) =>
  month(a) === month(b) ? `${day(a)}–${day(b)} ${month(b)}` : `${dayMonth(a)} – ${dayMonth(b)}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pct = (a: number, b: number) => Math.round((a / b) * 100);

const lessons = (p: ChildPeriod) => p.attendance.came + p.attendance.absent;
const marked = (p: ChildPeriod) => p.homework.done + p.homework.partial + p.homework.notDone;

/** Kunlar ro'yxati gap boshida: "Shanba, 12-dekabr" yoki "Dushanba, 8-dekabr va payshanba, 11-dekabr" */
function daysText(days: readonly ChildDayMark[]): string {
  const names = days.map((d) => dayName(d.date));
  const last = names.pop();
  if (!last) return "";
  return capital(names.length ? `${names.join(", ")} va ${last}` : last);
}

/** Darslar: "3 ta darsdan 2 tasiga keldi. Shanba, 12-dekabr kelmadi." */
function lessonsLine(w: ChildPeriod, days: readonly ChildDayMark[]): string {
  const n = lessons(w);
  if (!n) return "";
  const absent = days.filter((d) => d.status === "ABSENT");
  const late = days.filter((d) => d.status === "LATE");
  return [
    w.attendance.absent
      ? `${n} ta darsdan ${w.attendance.came} tasiga keldi.`
      : `Hamma darslarga keldi (${n} ta).`,
    absent.length ? `${daysText(absent)} kelmadi.` : "",
    late.length ? `${daysText(late)} kechikib keldi.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Uy vazifasi: "2 ta vazifadan 1 tasini qildi. Seshanba, 8-dekabrdagi vazifa qilinmagan." */
function homeworkLine(w: ChildPeriod, days: readonly ChildDayMark[]): string {
  const n = marked(w);
  if (!n) return "";
  const notDone = days.filter((d) => d.homework === "NOT_DONE");
  const partial = days.filter((d) => d.homework === "PARTIAL");
  const one = (list: readonly ChildDayMark[]) => (list.length === 1 ? "vazifa" : "vazifalar");
  return [
    w.homework.done === n
      ? `Hamma vazifalarni qildi (${n} ta).`
      : `${n} ta vazifadan ${w.homework.done} tasini qildi.`,
    notDone.length ? `${daysText(notDone)}dagi ${one(notDone)} qilinmagan.` : "",
    partial.length ? `${daysText(partial)}dagi ${one(partial)} chala qilingan.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Testlar: "oʻrtacha 56% natija." Topshirilmagan test nomi bilan */
function testsLine(w: ChildPeriod, missed: readonly string[]): string {
  return [
    w.averagePercent === null
      ? ""
      : w.tests === 1
        ? `1 ta test, natijasi ${w.averagePercent}%.`
        : `${w.tests} ta test, oʻrtacha natija ${w.averagePercent}%.`,
    missed.length ? `Topshirmagan: ${missed.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Oy (va boshidan beri, agar oydan farq qilsa): bitta oddiy gap, kasr va "davomat" so'zisiz */
function longLine(p: ChildPeriod | undefined): string {
  if (!p) return "";
  const parts = [
    lessons(p) ? `darslarning ${pct(p.attendance.came, lessons(p))}% iga keldi` : "",
    marked(p) ? `vazifalarning ${pct(p.homework.done, marked(p))}% ini qildi` : "",
    p.averagePercent === null ? "" : `testlarda oʻrtacha ${p.averagePercent}%`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(", ")}.` : "";
}

const sameFacts = (a: ChildPeriod | undefined, b: ChildPeriod) =>
  !!a &&
  a.attendance.came === b.attendance.came &&
  a.attendance.absent === b.attendance.absent &&
  a.homework.done === b.homework.done &&
  marked(a) === marked(b) &&
  a.averagePercent === b.averagePercent;

/** Haftaning asosiy gapi (vidjetdagi katta yozuv): davomat; dars belgilanmagan haftada testlar */
function headline(w: ChildPeriod): { value: string; tone: CardTone } {
  const n = lessons(w);
  if (n)
    return {
      value: w.attendance.absent
        ? `${n} ta darsdan ${w.attendance.came} tasiga keldi`
        : "Hamma darslarga keldi",
      tone: w.attendance.absent ? (w.attendance.came ? "warn" : "bad") : "good",
    };
  if (w.tests) return { value: `${w.tests} ta test topshirdi`, tone: "none" };
  return { value: "Test topshirmadi", tone: "bad" };
}

/** Matndagi belgi: qator nomi bo'yicha */
const ICONS: Record<string, string> = { Darslar: "✅", "Uy vazifasi": "📝", Testlar: "📊" };

/**
 * Ota-onaga haftalik hisobot (T-355, BR-PA03): oddiy tilda, har mavzu bitta qisqa qator, kunlar to'liq nomi va
 * sanasi bilan. Yozuvi yo'q mavzu tushib qoladi. "Boshidan beri" oy bilan bir xil bo'lsa yozilmaydi.
 * Haftada yozuv bo'lmasa null: bo'sh xabar yuborilmaydi. Faqat kabinetdagi faktlar (BR-PA01, BR-W05).
 */
export function parentWeekCard(child: string, p: ChildProgress): WidgetCard | null {
  const week = p.weeks.at(-1);
  const thisMonth = p.months.at(-1);
  if (!week) return null;
  const days = p.days.filter((d) => d.date >= week.start);
  const results = p.results.filter((r) => r.date >= week.start);
  if (!days.length && !results.length) return null;
  const missed = results.filter((r) => r.missed).map((r) => r.title);
  const rows: [string, string][] = [
    ["Darslar", lessonsLine(week, days)],
    ["Uy vazifasi", homeworkLine(week, days)],
    ["Testlar", testsLine(week, missed)],
    ["Bu oy", longLine(thisMonth)],
    ["Boshidan beri", sameFacts(thisMonth, p.total) ? "" : longLine(p.total)],
  ];
  const sunday = new Date(Date.parse(week.start) + 6 * 86_400_000).toISOString().slice(0, 10);
  return {
    kicker: "Haftalik hisobot",
    title: child,
    note: range(week.start, sunday),
    ...headline(week),
    rows: rows.filter(([, v]) => v),
  };
}

/** Boy xabar ketmasa oddiy matn: xuddi shu faktlar, har mavzu o'z qatorida */
export const parentWeekText = (c: WidgetCard) =>
  [
    `<b>${esc(c.title)}</b> bu hafta (${c.note}):`,
    ...(c.rows ?? []).map(([k, v]) =>
      ICONS[k] ? `${ICONS[k]} <b>${esc(k)}:</b> ${esc(v)}` : `${esc(k)} ${esc(v)}`,
    ),
  ].join("\n");
