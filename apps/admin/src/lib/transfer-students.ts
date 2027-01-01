import type { TransferFile, TransferRow, TransferStatus } from "@samarqand/shared";
import {
  ACCOUNT,
  accountCells,
  byKeys,
  col,
  day,
  nameOf,
  phone,
  tech,
  yes,
  type Look,
  type Section,
  type Student,
} from "./transfer-format";
import type { XlsxCell } from "./xlsx";
import type { BookColumn } from "./xlsx-book";

const STATUS: Record<TransferStatus, string> = {
  STUDYING: "Oʻqiyapti",
  ARCHIVED: "Guruh arxivda",
  LEFT: "Tugatgan",
  DELETED: "Oʻchirilgan",
  NONE: "Guruhga qoʻshilmagan",
};
const ORDER: TransferStatus[] = ["STUDYING", "ARCHIVED", "LEFT", "DELETED", "NONE"];
const ACCESS = { AUTO: "Oddiy", FREE: "Bepul", CLOSED: "Yopilgan" } as const;
const ROLE: Record<TransferRow<"others">["role"], string> = {
  STUDENT: "Botga kirib toʻxtagan",
  PARENT: "Ota-ona, farzandi ulanmagan",
  ASSISTANT: "Yordamchi",
  TEACHER: "Ustoz",
};

const COLUMNS: BookColumn[] = [
  ...[col("Ism-familiya"), col("Guruh"), col("Holati"), col("Telefon"), col("Guruhga qoʻshilgan", "date")],
  ...[col("Kirishi"), col("Chegirma, %", "int"), col("Chegirma, soʻm", "int")],
  ...[col("Jami toʻlagan, soʻm", "int"), col("Toʻlangan muddat", "date")],
  ...[col("Ota-ona telefoni"), col("Bloklangan"), col("Roʻyxatga olingan", "date")],
  ...[col("Oxirgi kirgan", "date"), col("Oʻchirilgan sana", "date")],
  ...tech("id", "telegramId", "firstName", "lastName", "username", "phone", "isBlocked", "accepted"),
  ...tech("groupId", "lastGroupId", "joinedAt", "createdAt", "blockedReason", "lastSeenAt", "deletedAt"),
  ...tech("role", "permissions", "salaryUzs", "acceptedAt", "acceptedBy", "registeredAt"),
];

/** Hisobga kiradigan to'lovlar: tasdiqlangan; o'chirilgani faqat o'quvchining o'zi ham o'chirilgan bo'lsa */
const paidBy = (s: Student, f: TransferFile) =>
  f.payments.filter(
    (p) => p.studentId === s.id && p.status === "APPROVED" && (!p.deletedAt || !!s.deletedAt),
  );

/** Guruhi: hech qachon guruhda bo'lmaganda bo'sh, bo'lgani aniq, lekin qaysisi topilmasa «Saqlanmagan» */
function groupCell(s: Student, status: TransferStatus, name: string): string | null {
  if (s.groupId || s.lastGroup || status === "LEFT") return name;
  return status === "DELETED" && s.accepted ? name : null;
}

function studentRow(s: Student, f: TransferFile, look: Look): XlsxCell[] {
  const paid = paidBy(s, f);
  const until = paid.flatMap((p) => day(p.endsAt) ?? []).sort();
  const { name, group } = look.student(s.id);
  const status = look.status(s.id);
  return [
    ...[name, groupCell(s, status, group), s.accepted || s.deletedAt ? STATUS[status] : "Qabul qilinmagan"],
    ...[phone(s.phone), day(s.joinedAt), ACCESS[s.access], s.discountPct, s.discountUzs],
    ...[paid.reduce((n, p) => n + p.amount, 0), until.at(-1) ?? null],
    ...[s.parentPhones.map(phone).join(", "), s.isBlocked ? s.blockedReason || "ha" : null],
    ...[day(s.createdAt), day(s.lastSeenAt), day(s.deletedAt)],
    ...[s.id, s.telegramId, s.firstName, s.lastName, s.username, s.phone, yes(s.isBlocked), yes(s.accepted)],
    ...[s.groupId, s.lastGroup?.id ?? null, s.joinedAt, s.createdAt],
    ...[s.blockedReason, s.lastSeenAt, s.deletedAt],
    ...[s.role, s.permissions.join(","), s.salaryUzs, s.acceptedAt, s.acceptedBy, s.registeredAt],
  ];
}

/** Boshqa foydalanuvchi shu ustunlarda: ismi, raqami va kimligi */
function otherRow(p: TransferRow<"others">): XlsxCell[] {
  const known: Record<string, XlsxCell> = {
    ...{ "Ism-familiya": nameOf(p), Holati: ROLE[p.role], Telefon: phone(p.phone) },
    ...{ "Roʻyxatga olingan": day(p.createdAt), id: p.id, telegramId: p.telegramId, firstName: p.firstName },
    ...{
      lastName: p.lastName,
      username: p.username,
      phone: p.phone,
      createdAt: p.createdAt,
      accepted: yes(false),
    },
    ...{ Bloklangan: p.isBlocked ? p.blockedReason || "ha" : null, "Oxirgi kirgan": day(p.lastSeenAt) },
    ...Object.fromEntries(accountCells(p).map((v, i) => [ACCOUNT[i], v])),
  };
  return COLUMNS.map((c) => known[c.title] ?? null);
}

/** «Oʻquvchilar»: o'qiyotgan, tugatgan, o'chirilganlar; qabul qilinmagan, o'qimagan va boshqalar «Qoʻshimcha» da */
export function studentSections(f: TransferFile, look: Look): [Section, Section] {
  const sorted = [...f.students].sort(
    byKeys(
      (s) => ORDER.indexOf(look.status(s.id)),
      (s) => look.student(s.id).group,
      (s) => look.student(s.id).name,
    ),
  );
  const [main, rest] = [false, true].map((none) =>
    sorted.filter((s) => (look.status(s.id) === "NONE") === none),
  ) as [Student[], Student[]];
  const rows = (list: Student[]) => list.map((s) => studentRow(s, f, look));
  const note = "Sana: ilovada roʻyxatga olingan kun";
  return [
    {
      name: "Oʻquvchilar",
      columns: COLUMNS,
      rows: rows(main),
      days: main.map((s) => day(s.createdAt)),
      note,
    },
    {
      name: "Qoʻshimcha",
      columns: COLUMNS,
      rows: [...rows(rest), ...f.others.map(otherRow)],
      days: [...rest, ...f.others].map((s) => day(s.createdAt)),
      note: "Qabul qilinmaganlar, guruhga hech qoʻshilmaganlar, xodimlar va botga kirib toʻxtaganlar",
    },
  ];
}
