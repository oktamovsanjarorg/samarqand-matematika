import {
  ATTENDANCE_LABELS,
  GROUP_BILLING_LABELS,
  HOMEWORK_LABELS,
  TRANSFER_FORMAT,
  type TransferFile,
  type TransferRow,
} from "@samarqand/shared";
import { extraSections } from "./transfer-book-extra";
import { testSections } from "./transfer-book-tests";
import {
  ACCOUNT,
  accountCells,
  byKeys,
  col,
  day,
  human,
  lookup,
  nameOf,
  phone,
  tech,
  type Look,
  type Section,
} from "./transfer-format";
import { studentSections } from "./transfer-students";
import { summarySheet } from "./transfer-summary";
import type { BookSheet } from "./xlsx-book";

/**
 * T-408: hamma ma'lumot ustoz o'qiydigan Excel ko'rinishida. Ko'rinadigan ustunlar odam uchun, o'ng chetdagi
 * yashirin ustunlar (id, aniq vaqt) faylni o'qiydigan dastur uchun. Bor ustunning nomi yoki ma'nosi o'zgarsa
 * TRANSFER_FORMAT ham o'zgaradi: Ustoz platformasi ustunni nomidan topadi. Yangi ustun va varaq qo'shish mumkin.
 */
function billing(g: TransferRow<"groups">): string | null {
  if (!g.billingMode) return null;
  const label = GROUP_BILLING_LABELS[g.billingMode];
  if (g.billingMode === "CALENDAR" && g.billingDay) return `${label}, har oyning ${g.billingDay}-sanasi`;
  return g.billingMode === "TERM" && g.termEndsAt ? `${label}: ${human(g.termEndsAt)}` : label;
}
const groupStatus = (g: TransferRow<"groups">) =>
  g.deletedAt ? "Oʻchirilgan" : g.isActive ? "Faol" : "Arxivda";

function groupsSheet(f: TransferFile, look: Look): Section {
  const count = (id: string, ...of: string[]) =>
    f.students.filter((s) => (s.groupId ?? s.lastGroup?.id) === id && of.includes(look.status(s.id))).length;
  // O'chirilgan guruhning narxi saqlanmagan bo'lishi mumkin: tarif narxi yozilsa noto'g'ri bo'ladi
  const price = (g: TransferRow<"groups">) => g.priceUzs ?? (g.deletedAt ? null : f.planPriceUzs);
  return {
    name: "Guruhlar",
    days: f.groups.map((g) => day(g.createdAt)),
    note: "Sana: guruh ochilgan kun",
    columns: [
      ...[col("Guruh"), col("Holati"), col("Dars vaqti"), col("Oylik narxi, soʻm", "int")],
      ...[col("Oʻqiyapti", "int"), col("Tugatgan", "int"), col("Ochilgan sana", "date")],
      ...[col("Toʻlov turi"), col("Oʻchirilgan sana", "date")],
      ...tech("id", "narx_manbai", "createdAt", "billingMode", "billingDay", "termEndsAt", "deletedAt"),
    ],
    rows: [...f.groups]
      .sort(
        byKeys(
          (g) => (g.deletedAt ? 2 : g.isActive ? 0 : 1),
          (g) => g.name,
        ),
      )
      .map((g) => [
        ...[g.name, groupStatus(g), g.schedule, price(g)],
        ...[count(g.id, "STUDYING"), count(g.id, "LEFT", "ARCHIVED"), day(g.createdAt)],
        ...[billing(g), day(g.deletedAt)],
        ...[g.id, g.priceUzs === null ? "tarif" : "guruh", g.createdAt],
        ...[g.billingMode, g.billingDay, g.termEndsAt, g.deletedAt],
      ]),
  };
}

const LINK = { APPROVED: "Ulangan", PENDING: "Kutilmoqda", REJECTED: "Rad etilgan" } as const;

function parentsSheet(f: TransferFile, look: Look): Section {
  return {
    name: "Ota-onalar",
    days: f.parents.map((p) => day(p.createdAt)),
    note: "Har qator bitta farzand: ikki farzandli ota-ona ikki qatorda",
    columns: [
      ...[col("Ota-ona"), col("Telefon"), col("Farzandi"), col("Farzandining guruhi")],
      ...[col("Holati"), col("Ulangan sana", "date"), col("Oʻchirilgan sana", "date")],
      ...tech("id", "studentId", "telegramId", "firstName", "lastName", "username", "phone"),
      ...tech("status", "createdAt", "deletedAt", ...ACCOUNT),
      ...tech("linkPhone", "flags", "reviewedBy", "reviewedAt", "rejectReason"),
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
        ...[p.deletedAt ? "Oʻchirilgan" : LINK[p.status], day(p.createdAt), day(p.deletedAt)],
        ...[p.id, p.studentId, p.telegramId, p.firstName, p.lastName, p.username, p.phone],
        ...[p.status, p.createdAt, p.deletedAt, ...accountCells(p)],
        ...[p.linkPhone, p.flags.join(","), p.reviewedBy, p.reviewedAt, p.rejectReason],
      ]),
  };
}

function attendanceSheet(f: TransferFile, look: Look): Section {
  const first = f.attendance.map((a) => a.date).sort()[0];
  return {
    name: "Davomat",
    days: f.attendance.map((a) => a.date),
    ...(first
      ? { note: `Ilova davomatni ${human(first)} dan yozib boshlagan, undan oldingisi ilovada yoʻq` }
      : {}),
    columns: [
      ...[col("Guruh"), col("Oʻquvchi"), col("Sana", "date"), col("Davomat"), col("Uy vazifasi")],
      ...[col("Izoh"), col("Belgilagan"), col("Oʻchirilgan sana", "date")],
      ...tech("studentId", "groupId", "deletedAt"),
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
        ...[a.note, a.markedBy, day(a.deletedAt), a.studentId, a.groupId, a.deletedAt],
      ]),
  };
}

const PAYMENT = { APPROVED: "Tasdiqlangan", PENDING: "Tekshirilmoqda", REJECTED: "Rad etilgan" } as const;

function paymentsSheet(f: TransferFile, look: Look): Section {
  const moved = f.payments.filter((p) => p.note?.includes("Excel importi")).length;
  return {
    name: "Toʻlovlar",
    days: f.payments.map((p) => day(p.paidAt)),
    ...(moved
      ? {
          note: `${moved} tasi ilovagacha Exceldan koʻchirilgan, ularda sana oʻrniga oyning birinchi kuni turadi`,
        }
      : {}),
    columns: [
      ...[col("Oʻquvchi"), col("Guruh"), col("Toʻlangan kun", "date"), col("Summa, soʻm", "int")],
      ...[col("Turi"), col("Davr boshi", "date"), col("Davr oxiri", "date")],
      ...[col("Holati"), col("Izoh"), col("Oʻchirilgan sana", "date"), col("Chek")],
      ...[col("Chekni yuborgan"), col("Qabul qilgan")],
      ...tech("id", "studentId", "paidAt", "startsAt", "endsAt", "status", "deletedAt", "plan", "reviewedAt"),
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
        ...[day(p.startsAt), day(p.endsAt), p.deletedAt ? "Oʻchirilgan" : PAYMENT[p.status], p.note],
        ...[day(p.deletedAt), p.receipt ? "rasm" : null, p.submittedBy, p.reviewedBy],
        ...[p.id, p.studentId, p.paidAt, p.startsAt, p.endsAt, p.status, p.deletedAt, p.plan, p.reviewedAt],
      ]),
  };
}

const resultStatus = (r: TransferRow<"results">) =>
  r.deletedAt ? "Oʻchirilgan" : r.published ? "Eʼlon qilingan" : "Eʼlon qilinmagan";

function resultsSheet(f: TransferFile, look: Look): Section {
  const free = f.results.filter((r) => !r.studentId).length;
  return {
    name: "Test natijalari",
    days: f.results.map((r) => r.date),
    ...(free ? { note: `${free} tasi oʻquvchiga biriktirilmagan: ismi test varagʻida yozilganicha` } : {}),
    columns: [
      ...[col("Oʻquvchi"), col("Guruh"), col("Test"), col("Sana", "date"), col("Toʻgʻri javob", "int")],
      ...[
        col("Savollar soni", "int"),
        col("Foiz", "percent"),
        col("Notoʻgʻri", "int"),
        col("Javobsiz", "int"),
      ],
      ...[col("Ball", "decimal"), col("Daraja"), col("Holati"), col("Oʻchirilgan sana", "date")],
      ...tech(
        "id",
        "studentId",
        "testId",
        "name",
        "answers",
        "published",
        "deletedAt",
        "line",
        "phone",
        "percent",
      ),
    ],
    rows: f.results
      .map((r) => ({
        r,
        student: r.studentId ? look.student(r.studentId) : { name: r.name, group: "Biriktirilmagan" },
      }))
      .sort(
        byKeys(
          (x) => x.r.date,
          (x) => x.r.title,
          (x) => x.student.group,
          (x) => x.student.name,
        ),
      )
      .map(({ r, student }) => [
        ...[student.name, student.group, r.title, r.date, r.correct, r.questions, r.correct / r.questions],
        ...[r.wrong, r.blank, r.score, r.grade, resultStatus(r), day(r.deletedAt)],
        ...[r.id, r.studentId, r.testId, r.name, r.answers, r.published ? "ha" : "yoʻq", r.deletedAt],
        ...[r.line, r.phone, r.percent],
      ]),
  };
}

const shapeSheet = (f: TransferFile): BookSheet => ({
  name: "_shakl",
  hidden: true,
  columns: [col("kalit"), col("qiymat")],
  rows: [
    ["format", TRANSFER_FORMAT],
    ["exportedAt", f.exportedAt],
    ["planPriceUzs", f.planPriceUzs],
  ],
});

export function transferSheets(f: TransferFile): BookSheet[] {
  const look = lookup(f);
  const [students, rest] = studentSections(f, look);
  const sections = [
    ...[groupsSheet(f, look), students, parentsSheet(f, look), attendanceSheet(f, look)],
    ...[
      paymentsSheet(f, look),
      resultsSheet(f, look),
      ...extraSections(f, look),
      ...testSections(f, look),
      rest,
    ],
  ];
  return [summarySheet(f, sections), ...sections, shapeSheet(f)];
}
