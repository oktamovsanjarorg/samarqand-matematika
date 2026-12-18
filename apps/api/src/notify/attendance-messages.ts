import { type AttendanceStatus, type HomeworkStatus } from "@samarqand/shared";
import { esc } from "./notify.service";
import { plainDay } from "./plain-date";

const ATTENDANCE_TEXT: Record<AttendanceStatus, string> = {
  PRESENT: "darsga keldi",
  ABSENT: "darsga kelmadi",
  LATE: "darsga kechikdi",
};
const ATTENDANCE_YOU: Record<AttendanceStatus, string> = {
  PRESENT: "Darsga keldingiz",
  ABSENT: "Darsga kelmadingiz",
  LATE: "Darsga kechikdingiz",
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

/** R-12 (bot-01): birinchi qator javobning o'zi, tuzatish bo'lsa oldiga yoziladi */
const headline = (n: AttendanceNotice, text: string) =>
  `${n.correction ? "✏️ Tuzatish: " : ""}<b>${text}</b>`;

const where = (n: AttendanceNotice) => `${plainDay(n.date)}, ${esc(n.group)}`;

/** Uy vazifasi bitta so'z bilan */
const HOMEWORK_SHORT: Record<HomeworkStatus, string> = {
  DONE: "qilgan",
  PARTIAL: "chala",
  NOT_DONE: "qilmagan",
};

const lines = (n: AttendanceNotice) =>
  [
    n.homework ? `\nUy vazifasi: ${HOMEWORK_SHORT[n.homework]}` : "",
    n.note ? `\nUstoz: ${esc(n.note)}` : "",
  ].join("");

/** Kartochka sarlavhasi (boy xabar): HTML'siz, o'sha birinchi qator */
export const attendanceHeadline = (n: AttendanceNotice & { child: string }) =>
  `${n.correction ? "Tuzatish: " : ""}${n.child} ${ATTENDANCE_TEXT[n.status]}`;

/** Ota-onaga: farzandi darsga keldi/kelmadi/kechikdi (T-055, T-223) */
export const attendanceParentText = (n: AttendanceNotice & { child: string }) =>
  `${headline(n, `${esc(n.child)} ${ATTENDANCE_TEXT[n.status]}`)}\n${where(n)}${lines(n)}`;

/** O'quvchining o'ziga (T-223) */
export const attendanceStudentText = (n: AttendanceNotice) =>
  `${headline(n, ATTENDANCE_YOU[n.status])}\n${where(n)}${lines(n)}`;

/** T-243: xabari ketgan belgi olib tashlandi (adashib qo'yilgan) */
export interface AttendanceCancel {
  group: string;
  date: string;
}

export const attendanceCancelParentText = (n: AttendanceCancel & { child: string }) =>
  `✏️ <b>${esc(n.child)}</b> haqida ${plainDay(n.date)} kuni yuborilgan davomat xabari xato edi, ustoz uni olib tashladi (${esc(n.group)}). Eʼtibor bermang.`;

export const attendanceCancelStudentText = (n: AttendanceCancel) =>
  `✏️ Tuzatish: ${n.date} kungi davomat belgingiz bekor qilindi (${esc(n.group)}).`;
