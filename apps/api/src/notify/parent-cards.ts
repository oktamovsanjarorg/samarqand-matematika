import { ATTENDANCE_LABELS, HOMEWORK_LABELS } from "@samarqand/shared";
import { attendanceHeadline, type AttendanceNotice } from "./attendance-messages";
import { plainDay } from "./plain-date";
import type { CardTone, WidgetCard } from "./widget-card";

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const toneOf = (p: number): CardTone => (p >= 70 ? "good" : p >= 50 ? "warn" : "bad");

/** T-304: ota-onaga haftalik test natijasi kartochkasi (T-069 xabari bilan bir xil faktlar) */
export function weeklyParentCard(
  child: string,
  title: string,
  r: { score: number; total: number; place: number; participants: number } | null,
): WidgetCard {
  if (!r)
    return {
      kicker: `Haftalik test: ${title}`,
      title: child,
      value: "Topshirmadi",
      tone: "bad",
      note: "0 ball",
    };
  const p = pct(r.score, r.total);
  return {
    kicker: `Haftalik test: ${title}`,
    title: child,
    value: `${r.score}/${r.total}`,
    tone: toneOf(p),
    note: `${r.place}/${r.participants}-oʻrin · ${p}%`,
    percent: p,
  };
}

/** T-304: ota-onaga mock natijasi (BR-M05: kam qatnashchida taxminiy) */
export function mockParentCard(
  child: string,
  title: string,
  r: { scaled: number; scaleMax: number; grade: string | null; approx: boolean },
): WidgetCard {
  const p = pct(r.scaled, r.scaleMax);
  return {
    kicker: `Mock imtihon: ${title}`,
    title: child,
    value: `${r.scaled}/${r.scaleMax}`,
    tone: toneOf(p),
    note:
      [r.grade ? `daraja ${r.grade}` : null, r.approx ? "dastlabki" : null].filter(Boolean).join(" · ") ||
      undefined,
    percent: p,
  };
}

const ATT_TONE = { PRESENT: "good", LATE: "warn", ABSENT: "bad" } as const;

/** T-304: ota-onaga davomat kartochkasi: holat, sana va guruh, uy vazifasi va izoh */
export function attendanceParentCard(n: AttendanceNotice & { child: string }): WidgetCard {
  const rows: [string, string][] = [];
  if (n.homework) rows.push(["Uy vazifasi", HOMEWORK_LABELS[n.homework]]);
  if (n.note) rows.push(["Ustoz", n.note]);
  return {
    kicker: n.correction ? "Davomat (tuzatish)" : "Davomat",
    title: n.child,
    value: ATTENDANCE_LABELS[n.status],
    tone: ATT_TONE[n.status],
    headline: attendanceHeadline(n),
    note: `${plainDay(n.date)}, ${n.group}`,
    rows,
  };
}
