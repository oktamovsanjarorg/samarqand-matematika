import { z } from "zod";

/**
 * Yordamchi huquqlari (T-198): ustoz har biriga bo'limlarni tanlab beradi.
 * Bosh sahifa, statistika va AI yordamchi hamma xodimda; tariflar, karta, tushum, jurnal,
 * e'lon va xodimlar faqat ustozda (BR-A05).
 */
export const STAFF_PERMISSIONS = ["CONTENT", "TESTS", "STUDENTS", "GROUPS", "PAYMENTS", "CHATS"] as const;
export type StaffPermission = (typeof STAFF_PERMISSIONS)[number];

export const STAFF_PERMISSION_LABELS: Record<StaffPermission, { title: string; hint: string }> = {
  CONTENT: { title: "Kontent", hint: "Kurslar, mavzular, darslar, savollar, axlat qutisi" },
  TESTS: { title: "Testlar", hint: "Haftalik va mock testlar, javoblarni tekshirish va ball" },
  STUDENTS: { title: "Oʻquvchilar", hint: "Qabul qilish, kirish rejimi, bloklash, ota-ona soʻrovlari" },
  GROUPS: { title: "Guruhlar", hint: "Offline guruhlar, davomat, offline test natijalari" },
  PAYMENTS: { title: "Toʻlov cheklari", hint: "Cheklarni koʻrish, tasdiqlash va rad etish" },
  CHATS: { title: "AI suhbatlar", hint: "Oʻquvchilarning AI yordamchi bilan suhbatlarini oʻqish" },
};

/** Xodimning amaldagi huquqlari: ustozda hammasi, yordamchida berilgani, boshqalarda yo'q */
export function effectivePermissions(role: string, granted: readonly StaffPermission[]): StaffPermission[] {
  if (role === "TEACHER") return [...STAFF_PERMISSIONS];
  return role === "ASSISTANT" ? STAFF_PERMISSIONS.filter((p) => granted.includes(p)) : [];
}

/** Takrorlar olib tashlanadi, tartib STAFF_PERMISSIONS bo'yicha */
export const staffPermissions = z
  .array(z.enum(STAFF_PERMISSIONS))
  .max(STAFF_PERMISSIONS.length * 2)
  .transform((list) => STAFF_PERMISSIONS.filter((p) => list.includes(p)));

/** Xodim: ustoz (egasi, .env dagi OWNER_*) yoki yordamchi (T-086) */
export interface StaffRow {
  id: string;
  name: string;
  username: string | null;
  role: "TEACHER" | "ASSISTANT";
  lastSeenAt: string | null;
  /** Ustozda hammasi */
  permissions: StaffPermission[];
}

/** permissions berilmasa hammasi (avvalgi xulq) */
export const staffAdd = z.object({
  userId: z.string().min(1),
  permissions: staffPermissions.default([...STAFF_PERMISSIONS]),
});
export type StaffAdd = z.infer<typeof staffAdd>;

/** T-155: yordamchini havola bilan taklif qilish. Bitta faol havola, 24 soat, bir marta ishlaydi */
export const STAFF_INVITE_TTL_MS = 24 * 3_600_000;
/** Havola orqali kelgan yordamchi shu huquqlarni oladi */
export const staffInviteCreate = z.object({ permissions: staffPermissions.default([...STAFF_PERMISSIONS]) });
/** Mavjud yordamchining huquqlarini o'zgartirish */
export const staffPermissionsPatch = z.object({ permissions: staffPermissions });
export interface StaffInvite {
  /** t.me/<bot>?start=s_<kod>; bot nomi aniqlanmasa null (kod baribir ishlaydi) */
  link: string | null;
  code: string;
  expiresAt: string;
  permissions: StaffPermission[];
}
/** Bot → API: taklif kodini ishlatish natijasi */
export type StaffInviteStatus = "ok" | "invalid" | "already" | "teacher" | "parent" | "blocked";
export const staffInviteUse = z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
});
