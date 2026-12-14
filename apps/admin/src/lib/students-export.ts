import type { AdminStudentRow, StudentFilter } from "@samarqand/shared";
import { csvPhone, csvTime, downloadTable, type ExportFormat } from "./download";

const FILE: Record<StudentFilter, string> = {
  new: "Yangi oʻquvchilar",
  paid: "Toʻlagan oʻquvchilar",
  unpaid: "Toʻlamagan oʻquvchilar",
  expiring: "Obunasi tugayotgan oʻquvchilar",
  all: "Oʻquvchilar",
};

/** O'quvchilar ro'yxati Excel'ga (T-078): ekrandagi filtr va qidiruv bo'yicha */
export function exportStudents(
  rows: AdminStudentRow[],
  filter: StudentFilter,
  format: ExportFormat = "xlsx",
) {
  downloadTable(format, FILE[filter], [
    [
      "Ism",
      "Telegram",
      "Telefon",
      "Ota-ona telefoni",
      "Guruh",
      "Obuna tugashi",
      "Qabul qilingan",
      "Roʻyxatdan oʻtgan",
      "Oxirgi faollik",
    ],
    ...rows.map((s) => [
      s.fullName ?? s.telegramName,
      s.username ? `@${s.username}` : null,
      csvPhone(s.phone),
      s.parentPhones.map((p) => csvPhone(p)).join(", ") || null,
      s.groupName,
      csvTime(s.paidUntil),
      csvTime(s.acceptedAt),
      csvTime(s.createdAt),
      csvTime(s.lastSeenAt),
    ]),
  ]);
}
