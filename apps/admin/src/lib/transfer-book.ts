import {
  ATTENDANCE_LABELS,
  HOMEWORK_LABELS,
  TRANSFER_FORMAT,
  transferStatuses,
  type TransferFile,
  type TransferStatus,
  type TransferStudent,
} from "@samarqand/shared";
import type { XlsxCell } from "./xlsx";
import type { BookColumn, BookSheet } from "./xlsx-book";

/**
 * T-408: hamma ma'lumot ustoz o'qiydigan Excel ko'rinishida. Ko'rinadigan ustunlar odam uchun, o'ng chetdagi
 * yashirin ustunlar (id, aniq vaqt) faylni o'qiydigan dastur uchun. Ustun nomi yoki tartibi o'zgarsa
 * TRANSFER_FORMAT ham o'zgaradi: Ustoz platformasi ustunni nomidan topadi.
 */
const col = (title: string, kind?: BookColumn["kind"]): BookColumn => ({ title, ...(kind ? { kind } : {}) });
const tech = (...titles: string[]): BookColumn[] => titles.map((title) => ({ title, hidden: true }));
/** Toshkent kuni: 2026-12-26 */
const day = (iso: string | null) =>
  iso && new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Tashkent" });
/** +998 90 123 45 67; chet el raqami yozilganicha qoladi */
const phone = (p: string | null) =>
  p && p.replace(/^(\+?998)(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");
const nameOf = (p: { firstName: string; lastName: string | null }) =>
  [p.firstName, p.lastName].filter(Boolean).join(" ");
const collator = new Intl.Collator("uz", { numeric: true, sensitivity: "base" });
const byKeys =
  <T>(...keys: ((x: T) => string | number)[]) =>
  (a: T, b: T) =>
    keys.reduce((r, k) => r || collator.compare(String(k(a)), String(k(b))), 0);

const STATUS: Record<TransferStatus, string> = {
  STUDYING: "Oʻqiyapti",
  ARCHIVED: "Guruh arxivda",
  LEFT: "Tugatgan",
  NONE: "Guruhga qoʻshilmagan",
};
const ORDER: TransferStatus[] = ["STUDYING", "ARCHIVED", "LEFT", "NONE"];
const ACCESS = { AUTO: "Oddiy", FREE: "Bepul", CLOSED: "Yopilgan" } as const;
const NO_GROUP = "Saqlanmagan";

/** Har varaqda kerak bo'ladigan qidiruvlar */
function lookup(f: TransferFile) {
  const groups = new Map(f.groups.map((g) => [g.id, g.name]));
  const students = new Map(f.students.map((s) => [s.id, s]));
  const statuses = transferStatuses(f);
  const groupOf = (s: TransferStudent | undefined) =>
    (s?.groupId && groups.get(s.groupId)) || s?.lastGroup?.name || NO_GROUP;
  return {
    status: (id: string) => statuses.get(id) ?? "NONE",
    groupName: (id: string) => groups.get(id) ?? NO_GROUP,
    student: (id: string) => {
      const s = students.get(id);
      return { name: s ? s.fullName || nameOf(s) : "", group: groupOf(s) };
    },
  };
}
type Look = ReturnType<typeof lookup>;

function groupsSheet(f: TransferFile, look: Look): BookSheet {
  const count = (id: string, status: TransferStatus) =>
    f.students.filter((s) => (s.groupId ?? s.lastGroup?.id) === id && look.status(s.id) === status).length;
  return {
    name: "Guruhlar",
    columns: [
      ...[col("Guruh"), col("Holati"), col("Dars vaqti"), col("Oylik narxi, soʻm", "int")],
      ...[col("Oʻqiyapti", "int"), col("Tugatgan", "int"), col("Ochilgan sana", "date")],
      ...tech("id", "narx_manbai", "createdAt"),
    ],
    rows: [...f.groups]
      .sort(
        byKeys(
          (g) => (g.isActive ? 0 : 1),
          (g) => g.name,
        ),
      )
      .map((g) => [
        ...[g.name, g.isActive ? "Faol" : "Arxivda", g.schedule, g.priceUzs ?? f.planPriceUzs],
        ...[count(g.id, "STUDYING"), count(g.id, "LEFT") + count(g.id, "ARCHIVED"), day(g.createdAt)],
        ...[g.id, g.priceUzs === null ? "tarif" : "guruh", g.createdAt],
      ]),
  };
}

const STUDENT_COLUMNS: BookColumn[] = [
  ...[col("Ism-familiya"), col("Guruh"), col("Holati"), col("Telefon"), col("Guruhga qoʻshilgan", "date")],
  ...[col("Kirishi"), col("Chegirma, %", "int"), col("Chegirma, soʻm", "int")],
  ...[col("Jami toʻlagan, soʻm", "int"), col("Toʻlangan muddat", "date")],
  ...tech("id", "telegramId", "firstName", "lastName", "username", "phone", "isBlocked", "accepted"),
  ...tech("groupId", "lastGroupId", "joinedAt", "createdAt"),
];

function studentRow(s: TransferStudent, f: TransferFile, look: Look): XlsxCell[] {
  const paid = f.payments.filter((p) => p.studentId === s.id);
  const until = paid.flatMap((p) => day(p.endsAt) ?? []).sort();
  const { name, group } = look.student(s.id);
  const status = look.status(s.id);
  const yes = (v: boolean) => (v ? "ha" : "yoʻq");
  return [
    ...[
      name,
      status === "NONE" && !s.groupId ? null : group,
      s.accepted ? STATUS[status] : "Qabul qilinmagan",
    ],
    ...[phone(s.phone), day(s.joinedAt), ACCESS[s.access], s.discountPct, s.discountUzs],
    ...[paid.reduce((n, p) => n + p.amount, 0), until.at(-1) ?? null],
    ...[s.id, s.telegramId, s.firstName, s.lastName, s.username, s.phone, yes(s.isBlocked), yes(s.accepted)],
    ...[s.groupId, s.lastGroup?.id ?? null, s.joinedAt, s.createdAt],
  ];
}

/** Ko'rinadigan varaqda o'qiyotgan va tugatganlar; begona va hech qachon o'qimaganlar yashirin varaqda */
function studentSheets(f: TransferFile, look: Look): [BookSheet, BookSheet] {
  const sorted = [...f.students].sort(
    byKeys(
      (s) => ORDER.indexOf(look.status(s.id)),
      (s) => look.student(s.id).group,
      (s) => look.student(s.id).name,
    ),
  );
  const rows = (none: boolean) =>
    sorted.filter((s) => (look.status(s.id) === "NONE") === none).map((s) => studentRow(s, f, look));
  return [
    { name: "Oʻquvchilar", columns: STUDENT_COLUMNS, rows: rows(false) },
    { name: "Qoʻshimcha", hidden: true, columns: STUDENT_COLUMNS, rows: rows(true) },
  ];
}

function parentsSheet(f: TransferFile, look: Look): BookSheet {
  return {
    name: "Ota-onalar",
    columns: [
      ...[col("Ota-ona"), col("Telefon"), col("Farzandi"), col("Farzandining guruhi")],
      ...tech("id", "studentId", "telegramId", "firstName", "lastName", "username", "phone"),
    ],
    rows: f.parents
      .map((p) => ({ p, child: look.student(p.studentId) }))
      .sort(
        byKeys(
          (x) => x.child.group,
          (x) => x.child.name,
        ),
      )
      .map(({ p, child }) => [
        ...[nameOf(p), phone(p.phone), child.name, child.group],
        ...[p.id, p.studentId, p.telegramId, p.firstName, p.lastName, p.username, p.phone],
      ]),
  };
}

function attendanceSheet(f: TransferFile, look: Look): BookSheet {
  return {
    name: "Davomat",
    columns: [
      ...[
        col("Guruh"),
        col("Oʻquvchi"),
        col("Sana", "date"),
        col("Davomat"),
        col("Uy vazifasi"),
        col("Izoh"),
      ],
      ...tech("studentId", "groupId"),
    ],
    // Ismdoshlar aralashmasin: ismdan keyin id
    rows: f.attendance
      .map((a) => ({ a, group: look.groupName(a.groupId), name: look.student(a.studentId).name }))
      .sort(
        byKeys(
          (x) => x.group,
          (x) => x.name,
          (x) => x.a.studentId,
          (x) => x.a.date,
        ),
      )
      .map(({ a, group, name }) => [
        ...[group, name, a.date, ATTENDANCE_LABELS[a.status], a.homework && HOMEWORK_LABELS[a.homework]],
        ...[a.note, a.studentId, a.groupId],
      ]),
  };
}

function paymentsSheet(f: TransferFile, look: Look): BookSheet {
  return {
    name: "Toʻlovlar",
    columns: [
      ...[col("Oʻquvchi"), col("Guruh"), col("Toʻlangan kun", "date"), col("Summa, soʻm", "int")],
      ...[col("Turi"), col("Davr boshi", "date"), col("Davr oxiri", "date")],
      ...tech("id", "studentId", "paidAt", "startsAt", "endsAt"),
    ],
    rows: f.payments
      .map((p) => ({ p, student: look.student(p.studentId) }))
      .sort(
        byKeys(
          (x) => x.student.group,
          (x) => x.student.name,
          (x) => x.p.studentId,
          (x) => x.p.paidAt,
        ),
      )
      .map(({ p, student }) => [
        ...[student.name, student.group, day(p.paidAt), p.amount, p.method === "CASH" ? "Naqd" : "Karta"],
        ...[day(p.startsAt), day(p.endsAt), p.id, p.studentId, p.paidAt, p.startsAt, p.endsAt],
      ]),
  };
}

function resultsSheet(f: TransferFile, look: Look): BookSheet {
  return {
    name: "Test natijalari",
    columns: [
      ...[col("Oʻquvchi"), col("Guruh"), col("Test"), col("Sana", "date"), col("Toʻgʻri javob", "int")],
      ...[col("Savollar soni", "int"), col("Foiz", "percent"), ...tech("id", "studentId")],
    ],
    rows: f.results
      .map((r) => ({ r, student: look.student(r.studentId) }))
      .sort(
        byKeys(
          (x) => x.r.date,
          (x) => x.r.title,
          (x) => x.student.group,
          (x) => x.student.name,
        ),
      )
      .map(({ r, student }) => [
        ...[student.name, student.group, r.title, r.date, r.correct, r.questions],
        ...[r.correct / r.questions, r.id, r.studentId],
      ]),
  };
}

const shapeSheet = (f: TransferFile): BookSheet => ({
  name: "_shakl",
  hidden: true,
  columns: tech("kalit", "qiymat").map((c) => ({ title: c.title })),
  rows: [
    ["format", TRANSFER_FORMAT],
    ["exportedAt", f.exportedAt],
    ["planPriceUzs", f.planPriceUzs],
  ],
});

export function transferSheets(f: TransferFile): BookSheet[] {
  const look = lookup(f);
  const [students, extra] = studentSheets(f, look);
  return [
    ...[groupsSheet(f, look), students, parentsSheet(f, look), attendanceSheet(f, look)],
    ...[paymentsSheet(f, look), resultsSheet(f, look), extra, shapeSheet(f)],
  ];
}
