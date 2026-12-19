import type { Prisma } from "@samarqand/db";

/**
 * Bot foydalanuvchilar ro'yxatida "o'quvchi"/"mehmon" belgisi (BR-S12). SANOQ UCHUN EMAS:
 * o'quvchilar soni, to'lov va e'lon faqat ACTIVE_STUDENT (BR-S13, common/active-student.ts) bo'yicha.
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
