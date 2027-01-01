import {
  transferStatuses,
  type TransferFile,
  type TransferRow,
  type TransferStatus,
} from "@samarqand/shared";
import type { BookColumn, BookSheet } from "./xlsx-book";

/** T-408: ma'lumotlar Excel'i varaqlari uchun umumiy yordamchilar */
export type Student = TransferRow<"students">;
/** Varaq, undagi sanalar (YYYY-MM-DD) va izoh: oxirgi ikkisi «Umumiy» varag'iga */
export interface Section extends BookSheet {
  days: (string | null)[];
  note?: string;
}

export const col = (title: string, kind?: BookColumn["kind"]): BookColumn => ({
  title,
  ...(kind ? { kind } : {}),
});
export const tech = (...titles: string[]): BookColumn[] => titles.map((title) => ({ title, hidden: true }));

const zone = { timeZone: "Asia/Tashkent" };
/** Toshkent kuni: 2026-12-26 */
export const day = (iso: string | null) => iso && new Date(iso).toLocaleDateString("sv-SE", zone);
/** Toshkent vaqti: 14:05 */
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("sv-SE", { ...zone, hour: "2-digit", minute: "2-digit" });
/** Odam o'qiydigan sana: 02.12.2026 */
export const human = (d: string) => d.split("-").reverse().join(".");
/** +998 90 123 45 67; chet el raqami yozilganicha qoladi */
export const phone = (p: string | null) =>
  p && p.replace(/^(\+?998)(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");
export const yes = (v: boolean) => (v ? "ha" : "yoʻq");

/** Hisob ustunlari: o'quvchi, ota-ona va boshqalarda bir xil (T-417) */
export const ACCOUNT = [
  "role",
  "permissions",
  "salaryUzs",
  "isBlocked",
  "blockedReason",
  "lastSeenAt",
  "registeredAt",
];
type Account = Pick<
  Student,
  "role" | "permissions" | "salaryUzs" | "isBlocked" | "blockedReason" | "lastSeenAt" | "registeredAt"
>;
export const accountCells = (a: Account) => [
  ...[
    a.role,
    a.permissions.join(","),
    a.salaryUzs,
    yes(a.isBlocked),
    a.blockedReason,
    a.lastSeenAt,
    a.registeredAt,
  ],
];

const CHUNK = 32_000;
/** Qolgan maydonlar JSON matni: bitta katakka sig'masa keyingisida davom etadi, o'qiganda ulanadi (T-417) */
export const DATA = tech("data", "data2", "data3");
export const dataCells = (data: object): (string | null)[] => {
  const json = JSON.stringify(data);
  return DATA.map((_, i) => json.slice(i * CHUNK, (i + 1) * CHUNK) || null);
};

export const nameOf = (p: { firstName: string; lastName: string | null }) =>
  [p.firstName, p.lastName].filter(Boolean).join(" ");

const collator = new Intl.Collator("uz", { numeric: true, sensitivity: "base" });
export const byKeys =
  <T>(...keys: ((x: T) => string | number)[]) =>
  (a: T, b: T) =>
    keys.reduce((r, k) => r || collator.compare(String(k(a)), String(k(b))), 0);

export const NO_GROUP = "Saqlanmagan";

/** Har varaqda kerak bo'ladigan qidiruvlar */
export function lookup(f: TransferFile) {
  const groups = new Map(f.groups.map((g) => [g.id, g.name]));
  const students = new Map(f.students.map((s) => [s.id, s]));
  const people = new Map([...f.others, ...f.parents].map((p) => [p.id, nameOf(p)]));
  const children = new Map<string, string[]>();
  for (const p of f.parents) {
    const s = students.get(p.studentId);
    if (s) children.set(p.id, [...(children.get(p.id) ?? []), s.fullName || nameOf(s)]);
  }
  const statuses = transferStatuses(f);
  const groupOf = (s: Student | undefined) =>
    (s?.groupId && groups.get(s.groupId)) || s?.lastGroup?.name || NO_GROUP;
  return {
    status: (id: string): TransferStatus => statuses.get(id) ?? "NONE",
    groupName: (id: string) => groups.get(id) ?? NO_GROUP,
    student: (id: string) => {
      const s = students.get(id);
      return { name: s ? s.fullName || nameOf(s) : (people.get(id) ?? ""), group: groupOf(s) };
    },
    /** Kimligi: "Oʻquvchi", "Ota-ona (Aliyev Vali)" */
    kind: (id: string) => {
      if (students.has(id)) return "Oʻquvchi";
      const names = children.get(id);
      return names ? `Ota-ona (${names.join(", ")})` : "Boshqa";
    },
  };
}
export type Look = ReturnType<typeof lookup>;
