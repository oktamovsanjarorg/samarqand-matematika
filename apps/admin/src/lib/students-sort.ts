import { time, type AdminStudentRow, type SortOption } from "@samarqand/shared";

const name = (r: AdminStudentRow) => r.fullName ?? r.telegramName;
const student = (r: AdminStudentRow) => r.role === "STUDENT";
/** Davomat ulushi (0..1); belgi bo'lmasa null (pastda turadi) */
export const attendanceRate = (a: { present: number; total: number }) =>
  a.total ? a.present / a.total : null;

/** T-320: o'quvchilar ro'yxatini saralash variantlari */
export const STUDENT_SORTS: SortOption<AdminStudentRow>[] = [
  { id: "name", label: "Ism-familiya", value: name, dir: "asc" },
  {
    id: "debt",
    label: "Toʻlamaganlar birinchi",
    value: (r) => (student(r) ? Boolean(r.paidUntil) : null),
    dir: "asc",
  },
  { id: "paid", label: "Obuna tugashi", value: (r) => time(r.paidUntil), dir: "asc" },
  {
    id: "attendance",
    label: "Davomat % (30 kun)",
    value: (r) => (student(r) ? attendanceRate(r.attendance30) : null),
    dir: "asc",
  },
  { id: "absent", label: "Koʻp qoldirganlar", value: (r) => r.attendance30.absent || null, dir: "desc" },
  { id: "seen", label: "Oxirgi faollik", value: (r) => time(r.lastSeenAt), dir: "desc" },
  { id: "created", label: "Qoʻshilgan sana", value: (r) => time(r.createdAt), dir: "desc" },
  { id: "group", label: "Guruh nomi", value: (r) => r.groupName, dir: "asc" },
];
