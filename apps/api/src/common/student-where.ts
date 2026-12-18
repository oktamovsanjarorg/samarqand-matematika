import type { Prisma } from "@samarqand/db";

/**
 * "Haqiqiy o'quvchi" mezoni (BR-S12): roli STUDENT va ustoz qabul qilgan yoki guruhga biriktirilgan.
 * Ota-ona, xodim va faqat /start bosgan begona sanalmaydi. O'quvchi sanaladigan har joy shuni ishlatadi.
 */
export const STUDENT_WHERE = {
  role: "STUDENT",
  student: { is: { OR: [{ acceptedAt: { not: null } }, { groupId: { not: null } }] } },
} satisfies Prisma.UserWhereInput;

export const isStudent = (u: {
  role: string;
  student: { acceptedAt: Date | null; groupId: string | null } | null;
}) => u.role === "STUDENT" && !!(u.student?.acceptedAt || u.student?.groupId);

/** Guruh a'zolari: xodim yoki ota-onaga aylangan hisobning eski profili sanalmaydi */
export const GROUP_MEMBERS = { user: { role: "STUDENT" } } satisfies Prisma.StudentProfileWhereInput;
