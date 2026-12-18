import type { Prisma } from "@samarqand/db";

/**
 * Faol o'quvchi (BR-S13, Sanjar 2026-12-18): hamma sanoq va to'lov hisobining yagona ta'rifi.
 * Roli STUDENT, bloklanmagan, ustoz qabul qilgan va FAOL (arxivlanmagan) guruhda.
 * Guruhsiz, arxiv guruhdagi, qabul qilinmagan, faqat botdagi va ota-ona o'quvchi sanalmaydi va to'lamaydi.
 * O'quvchi bitta guruhda turadi (StudentProfile.groupId), shuning uchun har kim bir marta sanaladi.
 */
export const ACTIVE_GROUP = { isActive: true } satisfies Prisma.GroupWhereInput;

export const ACTIVE_PROFILE = {
  acceptedAt: { not: null },
  group: { is: ACTIVE_GROUP },
} satisfies Prisma.StudentProfileWhereInput;

export const ACTIVE_STUDENT = {
  role: "STUDENT",
  isBlocked: false,
  student: { is: ACTIVE_PROFILE },
} satisfies Prisma.UserWhereInput;

/** Guruh a'zosi sifatida sanaladigan profil (guruh o'zi faol ekani alohida tekshiriladi) */
export const GROUP_MEMBER = {
  acceptedAt: { not: null },
  user: { is: { role: "STUDENT", isBlocked: false } },
} satisfies Prisma.StudentProfileWhereInput;

/** ACTIVE_STUDENT bilan bir xil mezon, xotiradagi qator uchun */
export const isActiveStudent = (u: {
  role: string;
  isBlocked: boolean;
  student: { acceptedAt: Date | null; group: { isActive: boolean } | null } | null;
}) => u.role === "STUDENT" && !u.isBlocked && !!u.student?.acceptedAt && !!u.student.group?.isActive;
