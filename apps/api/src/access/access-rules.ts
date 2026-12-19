import type { Prisma } from "@samarqand/db";
import type { StudentAccess } from "@samarqand/shared";

export interface AccessFacts {
  mode: StudentAccess;
  accepted: boolean;
  approvedParents: number;
  paid: boolean;
}

/**
 * To'liq kirish (BR-A04): ustoz qabul qilgan + ota-ona tasdiqlagan + to'lov qilingan.
 * Ustoz qo'lda FREE qilsa shartlarsiz ochiq, CLOSED qilsa shartlar bajarilsa ham yopiq.
 */
export function isFullAccess(f: AccessFacts): boolean {
  if (f.mode !== "AUTO") return f.mode === "FREE";
  return f.accepted && f.approvedParents > 0 && f.paid;
}

/**
 * t1218: o'quvchi (a'zo) = ustoz qabul qilgan + faol guruhda. Guruhsiz yoki qabul qilinmagan hisob o'quvchi
 * sanalmaydi: to'lov qilmaydi, faqat ro'yxatdan o'tadi va ustozga yozadi. To'lov/ota-ona shartlari (BR-A04)
 * bundan alohida: ular pullik kontent ochilishini hal qiladi, a'zolik esa umuman kirishni.
 */
export function isMember(f: { accepted: boolean; groupActive: boolean }): boolean {
  return f.accepted && f.groupActive;
}

/** isMember'ning Prisma shakli: xabar yuboriladigan va hisobga olinadigan o'quvchilarni tanlashda (t1218) */
export const MEMBER_PROFILE = {
  acceptedAt: { not: null },
  group: { isActive: true },
} satisfies Prisma.StudentProfileWhereInput;
