import type { Prisma } from "@samarqand/db";

/**
 * To'lov hisoblari faqat guruhdagi o'quvchilar bo'yicha (to'lovlar ro'yxati, prognoz, to'lov statistikasi):
 * guruhsiz yozuvlar (ota-ona, sinab ko'rgan, chiqib ketgan) markazga to'lamaydi.
 */
export const IN_GROUP: Prisma.UserWhereInput = { student: { groupId: { not: null } } };
