import {
  describeResponse,
  type AdminStudentCard,
  type CsvCell,
  type StudentOfflineDetail,
  type WeeklyStudentItem,
  type WeeklyStudentResult,
} from "@samarqand/shared";
import { api } from "./api";
import { studentResultRows } from "./results-export";

const round = (x: number) => Math.round(x * 10) / 10;
const day = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");
const plain = (s: string | null) => (s ?? "").replace(/\$/g, "").trim() || null;

export interface StudentDetails {
  offline: StudentOfflineDetail[];
  weekly: WeeklyStudentResult[];
}

/** Kartani batafsil yuklash uchun: hamma offline va topshirilgan haftalik testlar (olinmaganini tashlaydi) */
export async function fetchStudentDetails(c: AdminStudentCard): Promise<StudentDetails> {
  const id = c.student.id;
  const [offline, weekly] = await Promise.all([
    api.get<StudentOfflineDetail[]>(`/admin/students/${id}/offline-results`).catch(() => []),
    Promise.all(
      c.weekly
        .filter((w) => w.submitted)
        .map((w) => api.get<WeeklyStudentResult>(`/admin/weekly/${w.id}/students/${id}`).catch(() => null)),
    ),
  ]);
  return { offline, weekly: weekly.filter((w): w is WeeklyStudentResult => w !== null) };
}

const HEAD = ["Tur", "Test", "Sana", "Oʻrin", "Boʻlim / savol", "Javobi", "Toʻgʻri javob", "Holat", "Ball"];

const mark = (i: WeeklyStudentItem) => (i.blank ? "–" : i.points > 0 ? "✔" : "✖");

function weeklyRows(c: AdminStudentCard, w: WeeklyStudentResult): CsvCell[][] {
  const row = c.weekly.find((x) => x.id === w.testId);
  const place = row?.place ? `${row.place}/${row.participants}` : null;
  const head = ["Haftalik", w.title, day(w.closesAt)] as const;
  return [
    [...head, place, "Jami", null, null, null, `${w.score}/${w.total}`],
    ...w.items.map((i): CsvCell[] => [
      ...head,
      null,
      `${i.order + 1}-savol${i.photos.length ? ` (yechim rasmi: ${i.photos.length} ta)` : ""}`,
      i.blank ? null : plain(describeResponse(i.question, i.response)),
      i.correctAnswer === null ? null : plain(describeResponse(i.question, i.correctAnswer)),
      mark(i),
      i.points,
    ]),
  ];
}

function offlineRows(o: StudentOfflineDetail): CsvCell[][] {
  const head = ["Offline", o.title, day(o.date), `${o.place}/${o.participants}`] as const;
  const sign = (a: string) => (a === "c" ? "✔" : a === "w" ? "✖" : "–");
  return [
    [
      ...head,
      "Jami",
      null,
      null,
      `${o.correct} toʻgʻri, ${o.wrong} xato, ${o.blank} boʻsh${o.grade ? `, daraja ${o.grade}` : ""}`,
      `${round(o.score)}/${o.scaleMax}`,
    ],
    ...o.sections.map((s) => [
      ...head,
      `Boʻlim: ${s.title}`,
      null,
      null,
      `${s.correct}/${s.max}`,
      round(s.points),
    ]),
    ...[...o.answers].flatMap((a, j) =>
      a === "-"
        ? []
        : [[...head, `${j + 1}-savol`, null, null, sign(a), a === "c" ? round(o.points[j] ?? 0) : 0]],
    ),
  ];
}

/** Karta natijalari batafsil: har test bo'yicha jami, bo'limlar va har savol (javob, to'g'ri javob, ✔/✖, ball) */
export function studentDetailRows(c: AdminStudentCard, d: StudentDetails): CsvCell[][] {
  const summary =
    (kind: number) =>
    (i: number): CsvCell[] => {
      const r = studentResultRows(c).slice(1);
      const offset = [0, c.weekly.length, c.weekly.length + c.mocks.length][kind] ?? 0;
      const x = r[offset + i] ?? [];
      return [x[0] ?? null, x[1] ?? null, x[2] ?? null, x[4] ?? null, "Jami", null, null, null, x[3] ?? null];
    };
  const weekly = c.weekly.flatMap((w, i) => {
    const full = d.weekly.find((x) => x.testId === w.id);
    return full ? weeklyRows(c, full) : [summary(0)(i)];
  });
  const mocks = c.mocks.map((_, i) => summary(1)(i));
  const offline = c.offline.flatMap((o, i) => {
    const full = d.offline.find((x) => x.id === o.id);
    return full ? offlineRows(full) : [summary(2)(i)];
  });
  return [HEAD, ...weekly, ...mocks, ...offline];
}
