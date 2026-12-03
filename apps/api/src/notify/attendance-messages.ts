import { HOMEWORK_LABELS, type AttendanceStatus, type HomeworkStatus } from "@samarqand/shared";
import { esc } from "./notify.service";

const ATTENDANCE_TEXT: Record<AttendanceStatus, string> = {
  PRESENT: "darsga keldi",
  ABSENT: "darsga kelmadi",
  LATE: "darsga kechikdi",
};
const ATTENDANCE_YOU: Record<AttendanceStatus, string> = {
  PRESENT: "darsga keldingiz",
  ABSENT: "darsga kelmadingiz",
  LATE: "darsga kechikdingiz",
};

/** Davomat xabari (T-223, BR-G03): holat, uy vazifasi va izoh. Oldin boshqasi yuborilgan bo'lsa "Tuzatish" */
export interface AttendanceNotice {
  group: string;
  date: string;
  status: AttendanceStatus;
  homework: HomeworkStatus | null;
  note: string | null;
  correction: boolean;
}

const noticeHead = (n: AttendanceNotice) => (n.correction ? "✏️ Tuzatish: " : "📋 ");
const noticeDetails = (n: AttendanceNotice) =>
  [
    n.homework ? `Uy vazifasi: ${HOMEWORK_LABELS[n.homework].toLowerCase()}` : null,
    n.note ? `Izoh: ${esc(n.note)}` : null,
  ]
    .filter((l) => l !== null)
    .map((l) => `\n${l}`)
    .join("");

/** Ota-onaga: farzandi darsga keldi/kelmadi/kechikdi (T-055, T-223) */
export const attendanceParentText = (n: AttendanceNotice & { child: string }) =>
  `${noticeHead(n)}<b>${esc(n.child)}</b> ${n.date} kuni ${ATTENDANCE_TEXT[n.status]} (${esc(n.group)}).${noticeDetails(n)}`;

/** O'quvchining o'ziga (T-223) */
export const attendanceStudentText = (n: AttendanceNotice) =>
  `${noticeHead(n)}${n.date} kuni ${ATTENDANCE_YOU[n.status]} (${esc(n.group)}).${noticeDetails(n)}`;

/** T-243: xabari ketgan belgi olib tashlandi (adashib qo'yilgan) */
export interface AttendanceCancel {
  group: string;
  date: string;
}

export const attendanceCancelParentText = (n: AttendanceCancel & { child: string }) =>
  `✏️ Tuzatish: <b>${esc(n.child)}</b> ${n.date} kungi davomat belgisi bekor qilindi (${esc(n.group)}).`;

export const attendanceCancelStudentText = (n: AttendanceCancel) =>
  `✏️ Tuzatish: ${n.date} kungi davomat belgingiz bekor qilindi (${esc(n.group)}).`;
